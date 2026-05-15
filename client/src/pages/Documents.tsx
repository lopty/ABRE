import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import {
  Plus, FileText, Download, Send, Trash2, Edit, X, Check,
  ChevronDown, Building2, User, Calendar, DollarSign, Printer,
  Eye, Mail, Clock, Package
} from 'lucide-react';
import toast from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

const DOCUMENT_TYPES = ['quotation', 'invoice', 'maintenance_invoice'] as const;
type DocumentType = typeof DOCUMENT_TYPES[number];

const DOC_LABELS: Record<DocumentType, string> = {
  quotation: 'Quotation',
  invoice: 'Invoice',
  maintenance_invoice: 'Maintenance Invoice',
};
const DOC_PREFIXES: Record<DocumentType, string> = {
  quotation: 'QUO',
  invoice: 'INV',
  maintenance_invoice: 'MAIN',
};

const STATUS_COLORS: Record<string, string> = {
  draft: 'text-gray-400 bg-gray-400/10',
  sent: 'text-blue-400 bg-blue-400/10',
  accepted: 'text-green-400 bg-green-400/10',
  rejected: 'text-red-400 bg-red-400/10',
  paid: 'text-purple-400 bg-purple-400/10',
};

const DOC_COLORS: Record<DocumentType, string> = {
  quotation: '#3b82f6',
  invoice: '#10b981',
  maintenance_invoice: '#f97316',
};

const CURRENCIES = ['AED', 'USD', 'EUR', 'GBP', 'SAR'];
const DEFAULT_TERMS = 'Payment is due within 30 days of issue. Late payments may incur additional charges.';
const DEFAULT_VAT = 5;

const DEAL_TYPE_LABELS: Record<string, string> = {
  secondary_market: 'Secondary Market Sale',
  off_plan: 'Off-Plan Sale',
  rental: 'Rental',
  daily_rental: 'Daily Rental',
  weekly_rental: 'Weekly Rental',
  monthly_rental: 'Monthly Rental',
  tour_package: 'Tour Package',
  car_rental: 'Car Rental',
  general: 'Service',
};

interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  vatAmount: number;
  total: number;
}

interface DocumentRecord {
  id: string;
  organizationId: string;
  branchId?: string;
  dealId?: string;
  clientId?: string;
  documentType: DocumentType;
  status: string;
  documentNumber: string;
  subject: string;
  lineItems: LineItem[];
  subtotal: string;
  vatTotal: string;
  grandTotal: string;
  currency: string;
  notes?: string;
  terms?: string;
  validUntil?: string;
  dueDate?: string;
  sentAt?: string;
  createdAt: string;
}

interface Branch { id: string; name: string; logo: string; primaryColor: string; phone: string; address: string; website: string; }
interface Client { id: string; name: string; company: string; email?: string; phone?: string; address?: string; }
interface Deal { id: string; title?: string; dealType: string; branchId?: string; }

// ─── Document HTML Generator ─────────────────────────────────────────────────

function generateDocumentHTML(
  doc: DocumentRecord,
  branch: Branch | null,
  client: Client | null,
  deal: Deal | null
): string {
  const color = branch?.primaryColor || '#2563eb';
  const today = new Date(doc.createdAt).toLocaleDateString('en-AE', { year: 'numeric', month: 'long', day: 'numeric' });
  const validDate = doc.validUntil ? new Date(doc.validUntil).toLocaleDateString('en-AE', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
  const dueDate = doc.dueDate ? new Date(doc.dueDate).toLocaleDateString('en-AE', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
  const typeLabel = DOC_LABELS[doc.documentType];
  const curr = doc.currency || 'AED';
  const items: LineItem[] = Array.isArray(doc.lineItems) ? doc.lineItems : [];

  const rowsHTML = items.map(item => `
    <tr style="border-bottom:1px solid #f0f0f0;">
      <td style="padding:10px 12px;font-size:13px;color:#333;">${item.description || ''}</td>
      <td style="padding:10px 12px;font-size:13px;color:#555;text-align:center;">${item.quantity}</td>
      <td style="padding:10px 12px;font-size:13px;color:#555;text-align:right;">${curr} ${Number(item.unitPrice).toFixed(2)}</td>
      <td style="padding:10px 12px;font-size:13px;color:#555;text-align:center;">${item.vatRate}%</td>
      <td style="padding:10px 12px;font-size:13px;color:#555;text-align:right;">${curr} ${Number(item.vatAmount).toFixed(2)}</td>
      <td style="padding:10px 12px;font-size:13px;font-weight:600;color:#222;text-align:right;">${curr} ${Number(item.total).toFixed(2)}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${typeLabel} ${doc.documentNumber}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; background:#fff; color:#222; }
  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display:none!important; }
  }
  .page { max-width:800px; margin:0 auto; padding:40px; }
  .header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:40px; }
  .logo-area img { max-height:60px; max-width:180px; object-fit:contain; }
  .logo-area .company-name { font-size:22px; font-weight:700; color:${color}; }
  .brand-info { font-size:12px; color:#666; line-height:1.6; margin-top:6px; }
  .doc-title-area { text-align:right; }
  .doc-type { font-size:28px; font-weight:700; color:${color}; text-transform:uppercase; letter-spacing:1px; }
  .doc-number { font-size:14px; color:#888; margin-top:4px; }
  .doc-date { font-size:13px; color:#555; margin-top:2px; }
  .divider { height:3px; background:${color}; border-radius:2px; margin-bottom:32px; }
  .meta-row { display:flex; justify-content:space-between; margin-bottom:32px; }
  .meta-box h4 { font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:${color}; margin-bottom:8px; }
  .meta-box p { font-size:13px; color:#333; line-height:1.7; }
  .meta-box .name { font-size:15px; font-weight:600; color:#111; }
  table { width:100%; border-collapse:collapse; margin-bottom:24px; }
  thead tr { background:${color}; }
  thead th { padding:10px 12px; font-size:12px; font-weight:600; color:#fff; text-align:left; }
  thead th:not(:first-child) { text-align:center; }
  thead th:last-child, thead th:nth-child(5), thead th:nth-child(3) { text-align:right; }
  tbody tr:nth-child(even) { background:#f9f9f9; }
  .totals { width:320px; margin-left:auto; }
  .totals-row { display:flex; justify-content:space-between; padding:8px 12px; font-size:13px; }
  .totals-row.subtotal { border-top:1px solid #eee; }
  .totals-row.vat { color:#666; }
  .totals-row.grand { background:${color}; color:#fff; font-size:16px; font-weight:700; border-radius:4px; margin-top:4px; }
  .notes-section { margin-top:32px; padding:16px; background:#f9f9f9; border-left:3px solid ${color}; border-radius:4px; }
  .notes-section h4 { font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:${color}; margin-bottom:8px; }
  .notes-section p { font-size:13px; color:#555; line-height:1.6; }
  .footer { margin-top:48px; padding-top:24px; border-top:1px solid #eee; display:flex; justify-content:space-between; align-items:center; }
  .footer-brand { font-size:13px; color:#888; }
  .footer-brand strong { color:${color}; }
  .signature-area { text-align:right; }
  .signature-line { width:160px; border-top:1px solid #ccc; margin-left:auto; margin-top:40px; padding-top:6px; font-size:12px; color:#888; }
  .print-btn { position:fixed; top:20px; right:20px; background:${color}; color:#fff; border:none; padding:10px 20px; border-radius:6px; font-size:14px; cursor:pointer; }
</style>
</head>
<body>
<button class="no-print print-btn" onclick="window.print()">🖨️ Print / Save PDF</button>
<div class="page">
  <div class="header">
    <div class="logo-area">
      ${branch?.logo ? `<img src="${branch.logo}" alt="${branch.name}" />` : `<div class="company-name">${branch?.name || 'Al Basel Group'}</div>`}
      <div class="brand-info">
        ${branch?.address ? `<div>${branch.address}</div>` : ''}
        ${branch?.phone ? `<div>Tel: ${branch.phone}</div>` : ''}
        ${branch?.website ? `<div>${branch.website}</div>` : ''}
      </div>
    </div>
    <div class="doc-title-area">
      <div class="doc-type">${typeLabel}</div>
      <div class="doc-number">${doc.documentNumber}</div>
      <div class="doc-date">Date: ${today}</div>
      ${validDate ? `<div class="doc-date">Valid Until: ${validDate}</div>` : ''}
      ${dueDate ? `<div class="doc-date">Due Date: ${dueDate}</div>` : ''}
    </div>
  </div>
  <div class="divider"></div>
  <div class="meta-row">
    <div class="meta-box">
      <h4>${doc.documentType === 'maintenance_invoice' ? 'Maintenance Partner' : 'Bill To'}</h4>
      ${client ? `
        <p class="name">${client.name}</p>
        ${client.company ? `<p>${client.company}</p>` : ''}
        ${client.address ? `<p>${client.address}</p>` : ''}
        ${client.email ? `<p>${client.email}</p>` : ''}
        ${client.phone ? `<p>${client.phone}</p>` : ''}
      ` : '<p style="color:#aaa;font-style:italic;">No client specified</p>'}
    </div>
    <div class="meta-box" style="text-align:right;">
      ${doc.subject ? `<h4>Subject</h4><p class="name">${doc.subject}</p>` : ''}
      ${deal ? `<div style="margin-top:12px;"><h4>Reference Deal</h4><p>${deal.title || deal.dealType}</p></div>` : ''}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:35%">Description</th>
        <th style="text-align:center;width:8%">Qty</th>
        <th style="text-align:right;width:15%">Unit Price</th>
        <th style="text-align:center;width:8%">VAT%</th>
        <th style="text-align:right;width:14%">VAT Amt</th>
        <th style="text-align:right;width:15%">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHTML || `<tr><td colspan="6" style="padding:20px;text-align:center;color:#aaa;font-style:italic;">No line items</td></tr>`}
    </tbody>
  </table>
  <div class="totals">
    <div class="totals-row subtotal">
      <span>Subtotal</span>
      <span>${curr} ${Number(doc.subtotal || 0).toFixed(2)}</span>
    </div>
    <div class="totals-row vat">
      <span>VAT</span>
      <span>${curr} ${Number(doc.vatTotal || 0).toFixed(2)}</span>
    </div>
    <div class="totals-row grand">
      <span>Grand Total</span>
      <span>${curr} ${Number(doc.grandTotal || 0).toFixed(2)}</span>
    </div>
  </div>
  ${doc.notes ? `
  <div class="notes-section">
    <h4>Notes</h4>
    <p>${doc.notes}</p>
  </div>` : ''}
  ${doc.terms ? `
  <div class="notes-section" style="margin-top:12px;">
    <h4>Terms &amp; Conditions</h4>
    <p>${doc.terms}</p>
  </div>` : ''}
  <div class="footer">
    <div class="footer-brand">
      <strong>${branch?.name || 'Al Basel Group'}</strong><br/>
      <span>Thank you for your business.</span>
    </div>
    <div class="signature-area">
      <div class="signature-line">Authorized Signature</div>
    </div>
  </div>
</div>
</body>
</html>`;
}

// Roles that can create invoices and maintenance invoices
const FINANCE_ROLES = ['Admin', 'Organization Owner', 'Branch Manager', 'Finance Manager'];

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Documents() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const isFinanceRole = FINANCE_ROLES.includes(user?.role || '');
  // What types this user can CREATE
  const allowedTypes: DocumentType[] = isFinanceRole
    ? ['quotation', 'invoice', 'maintenance_invoice']
    : ['quotation'];

  const [activeTab, setActiveTab] = useState<'all' | DocumentType>('all');
  const [showModal, setShowModal] = useState(false);
  const [editDoc, setEditDoc] = useState<DocumentRecord | null>(null);
  const [showPreview, setShowPreview] = useState<DocumentRecord | null>(null);
  const [showSendModal, setShowSendModal] = useState<DocumentRecord | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Fetch all documents
  const { data: docs = [], isLoading } = useQuery<DocumentRecord[]>({
    queryKey: ['documents'],
    queryFn: async () => {
      const r = await fetch('/api/documents', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      if (!r.ok) throw new Error('Failed');
      return r.json();
    },
  });

  // Fetch branches, clients, deals for pickers
  const { data: branches = [] } = useQuery<Branch[]>({
    queryKey: ['branches'],
    queryFn: async () => {
      const r = await fetch('/api/branches', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      if (!r.ok) return [];
      return r.json();
    },
  });
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ['crm-clients'],
    queryFn: async () => {
      const r = await fetch('/api/crm/clients', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      if (!r.ok) return [];
      return r.json();
    },
  });
  const { data: deals = [] } = useQuery<Deal[]>({
    queryKey: ['deals'],
    queryFn: async () => {
      const r = await fetch('/api/deals', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      if (!r.ok) return [];
      return r.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(`/api/documents/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!r.ok) throw new Error('Failed');
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['documents'] }); toast.success('Document deleted'); setDeleteConfirm(null); },
    onError: () => toast.error('Failed to delete document'),
  });

  const filtered = useMemo(() =>
    activeTab === 'all' ? docs : docs.filter(d => d.documentType === activeTab),
    [docs, activeTab]
  );

  const branchMap = useMemo(() => Object.fromEntries(branches.map(b => [b.id, b])), [branches]);
  const clientMap = useMemo(() => Object.fromEntries(clients.map(c => [c.id, c])), [clients]);
  const dealMap = useMemo(() => Object.fromEntries(deals.map(d => [d.id, d])), [deals]);

  function openPrintWindow(doc: DocumentRecord) {
    const branch = doc.branchId ? branchMap[doc.branchId] : null;
    const client = doc.clientId ? clientMap[doc.clientId] : null;
    const deal = doc.dealId ? dealMap[doc.dealId] : null;
    const html = generateDocumentHTML(doc, branch, client, deal);
    const w = window.open('', '_blank');
    if (!w) { toast.error('Popup blocked — allow popups to download PDF'); return; }
    w.document.write(html);
    w.document.close();
  }

  const counts = useMemo(() => ({
    all: docs.length,
    quotation: docs.filter(d => d.documentType === 'quotation').length,
    invoice: docs.filter(d => d.documentType === 'invoice').length,
    maintenance_invoice: docs.filter(d => d.documentType === 'maintenance_invoice').length,
  }), [docs]);

  return (
    <div style={{ padding: '24px', maxWidth: '1300px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--theme-text-primary)' }}>Documents</h1>
          <p style={{ fontSize: '14px', color: 'var(--theme-text-muted)', marginTop: '4px' }}>
            Quotations, Invoices &amp; Maintenance Invoices — all industries
          </p>
        </div>
        <button
          onClick={() => { setEditDoc(null); setShowModal(true); }}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}
        >
          <Plus size={16} /> New Document
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {(['all', ...DOCUMENT_TYPES] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '8px 16px', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', border: 'none', transition: 'all 0.15s',
              background: activeTab === tab ? (tab === 'all' ? '#2563eb' : DOC_COLORS[tab as DocumentType]) : 'var(--theme-bg-tertiary)',
              color: activeTab === tab ? '#fff' : 'var(--theme-text-muted)',
            }}
          >
            {tab === 'all' ? 'All' : DOC_LABELS[tab as DocumentType]} ({counts[tab === 'all' ? 'all' : tab as DocumentType]})
          </button>
        ))}
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        {[
          { label: 'Total Documents', value: docs.length, icon: <FileText size={18} />, color: '#2563eb' },
          { label: 'Draft', value: docs.filter(d => d.status === 'draft').length, icon: <Clock size={18} />, color: '#6b7280' },
          { label: 'Sent', value: docs.filter(d => d.status === 'sent').length, icon: <Send size={18} />, color: '#3b82f6' },
          { label: 'Paid', value: docs.filter(d => d.status === 'paid').length, icon: <Check size={18} />, color: '#10b981' },
        ].map(card => (
          <div key={card.label} style={{ background: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: `${card.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: card.color }}>{card.icon}</div>
            <div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)' }}>{card.value}</div>
              <div style={{ fontSize: '12px', color: 'var(--theme-text-muted)' }}>{card.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div style={{ background: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)', borderRadius: '12px', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--theme-text-muted)' }}>Loading documents…</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '60px', textAlign: 'center' }}>
            <FileText size={40} style={{ margin: '0 auto 12px', color: 'var(--theme-text-muted)', display: 'block' }} />
            <p style={{ color: 'var(--theme-text-muted)', fontWeight: 500 }}>No documents yet</p>
            <p style={{ color: 'var(--theme-text-muted)', fontSize: '13px', marginTop: '4px' }}>Click "New Document" to create your first one.</p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--theme-border)' }}>
                {['Number', 'Type', 'Subject', 'Client', 'Branch', 'Total', 'Status', 'Date', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '12px 16px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--theme-text-muted)', textAlign: h === 'Total' ? 'right' : 'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(doc => {
                const branch = doc.branchId ? branchMap[doc.branchId] : null;
                const client = doc.clientId ? clientMap[doc.clientId] : null;
                const color = DOC_COLORS[doc.documentType] || '#2563eb';
                return (
                  <tr key={doc.id} style={{ borderBottom: '1px solid var(--theme-border)', transition: 'background 0.1s' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--theme-bg-tertiary)')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color }}>
                      {doc.documentNumber}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', background: `${color}18`, color }}>
                        {DOC_LABELS[doc.documentType]}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--theme-text-primary)', maxWidth: '180px' }}>
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.subject || '—'}</div>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--theme-text-secondary)' }}>
                      {client ? (
                        <div>
                          <div style={{ fontWeight: 500, color: 'var(--theme-text-primary)' }}>{client.name}</div>
                          {client.company && <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)' }}>{client.company}</div>}
                        </div>
                      ) : '—'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--theme-text-muted)' }}>
                      {branch?.name || '—'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)', textAlign: 'right' }}>
                      {doc.currency} {Number(doc.grandTotal || 0).toLocaleString('en-AE', { minimumFractionDigits: 2 })}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', textTransform: 'capitalize' }}
                        className={STATUS_COLORS[doc.status] || 'text-gray-400 bg-gray-400/10'}>
                        {doc.status}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--theme-text-muted)' }}>
                      {new Date(doc.createdAt).toLocaleDateString('en-AE')}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <ActionBtn icon={<Eye size={14} />} title="Preview" onClick={() => setShowPreview(doc)} />
                        <ActionBtn icon={<Printer size={14} />} title="Download PDF" onClick={() => openPrintWindow(doc)} />
                        <ActionBtn icon={<Mail size={14} />} title="Send via Email" onClick={() => setShowSendModal(doc)} />
                        <ActionBtn icon={<Edit size={14} />} title="Edit" onClick={() => { setEditDoc(doc); setShowModal(true); }} />
                        <ActionBtn icon={<Trash2 size={14} />} title="Delete" danger onClick={() => setDeleteConfirm(doc.id)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Document Builder Modal */}
      {showModal && (
        <DocumentBuilderModal
          doc={editDoc}
          branches={branches}
          clients={clients}
          deals={deals}
          allowedTypes={allowedTypes}
          onClose={() => { setShowModal(false); setEditDoc(null); }}
          onSaved={() => { qc.invalidateQueries({ queryKey: ['documents'] }); setShowModal(false); setEditDoc(null); }}
        />
      )}

      {/* Preview Modal */}
      {showPreview && (
        <PreviewModal
          doc={showPreview}
          branch={showPreview.branchId ? branchMap[showPreview.branchId] : null}
          client={showPreview.clientId ? clientMap[showPreview.clientId] : null}
          deal={showPreview.dealId ? dealMap[showPreview.dealId] : null}
          onClose={() => setShowPreview(null)}
          onPrint={() => openPrintWindow(showPreview)}
          onSend={() => { setShowSendModal(showPreview); setShowPreview(null); }}
        />
      )}

      {/* Send Email Modal */}
      {showSendModal && (
        <SendEmailModal
          doc={showSendModal}
          branch={showSendModal.branchId ? branchMap[showSendModal.branchId] : null}
          client={showSendModal.clientId ? clientMap[showSendModal.clientId] : null}
          deal={showSendModal.dealId ? dealMap[showSendModal.dealId] : null}
          onClose={() => setShowSendModal(null)}
          onSent={() => { qc.invalidateQueries({ queryKey: ['documents'] }); setShowSendModal(null); }}
        />
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div style={{ background: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)', borderRadius: '12px', padding: '28px', width: '360px', textAlign: 'center' }}>
            <Trash2 size={36} style={{ color: '#ef4444', margin: '0 auto 12px' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--theme-text-primary)', marginBottom: '8px' }}>Delete Document?</h3>
            <p style={{ fontSize: '13px', color: 'var(--theme-text-muted)', marginBottom: '20px' }}>This action cannot be undone.</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button onClick={() => setDeleteConfirm(null)} style={{ padding: '8px 20px', background: 'var(--theme-bg-tertiary)', color: 'var(--theme-text-primary)', border: '1px solid var(--theme-border)', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}>Cancel</button>
              <button onClick={() => deleteMutation.mutate(deleteConfirm)} style={{ padding: '8px 20px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Action Button ────────────────────────────────────────────────────────────

function ActionBtn({ icon, title, onClick, danger }: { icon: React.ReactNode; title: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      title={title}
      onClick={onClick}
      style={{
        width: '28px', height: '28px', borderRadius: '6px', border: 'none', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: danger ? '#ef444418' : 'var(--theme-bg-tertiary)',
        color: danger ? '#ef4444' : 'var(--theme-text-muted)',
        transition: 'all 0.15s',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = danger ? '#ef444430' : 'var(--theme-border)'; e.currentTarget.style.color = danger ? '#ef4444' : 'var(--theme-text-primary)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = danger ? '#ef444418' : 'var(--theme-bg-tertiary)'; e.currentTarget.style.color = danger ? '#ef4444' : 'var(--theme-text-muted)'; }}
    >
      {icon}
    </button>
  );
}

// ─── Document Builder Modal ───────────────────────────────────────────────────

interface BuilderProps {
  doc: DocumentRecord | null;
  branches: Branch[];
  clients: Client[];
  deals: Deal[];
  allowedTypes: DocumentType[];
  onClose: () => void;
  onSaved: () => void;
}

function newItem(): LineItem {
  return { id: Date.now().toString(), description: '', quantity: 1, unitPrice: 0, vatRate: DEFAULT_VAT, vatAmount: 0, total: 0 };
}

function calcItem(item: Partial<LineItem>): LineItem {
  const qty = Number(item.quantity) || 0;
  const price = Number(item.unitPrice) || 0;
  const vat = Number(item.vatRate) || 0;
  const base = qty * price;
  const vatAmt = base * (vat / 100);
  return { ...item as LineItem, vatAmount: vatAmt, total: base + vatAmt };
}

function calcTotals(items: LineItem[]) {
  const sub = items.reduce((s, i) => s + (i.quantity * i.unitPrice), 0);
  const vat = items.reduce((s, i) => s + i.vatAmount, 0);
  return { subtotal: sub, vatTotal: vat, grandTotal: sub + vat };
}

function DocumentBuilderModal({ doc, branches, clients, deals, allowedTypes, onClose, onSaved }: BuilderProps) {
  const qc = useQueryClient();
  const [type, setType] = useState<DocumentType>(doc?.documentType || 'quotation');
  const [branchId, setBranchId] = useState(doc?.branchId || (branches[0]?.id || ''));
  const [clientId, setClientId] = useState(doc?.clientId || '');
  const [dealId, setDealId] = useState(doc?.dealId || '');
  const [status, setStatus] = useState(doc?.status || 'draft');
  const [docNumber, setDocNumber] = useState(doc?.documentNumber || '');
  const [subject, setSubject] = useState(doc?.subject || '');
  const [currency, setCurrency] = useState(doc?.currency || 'AED');
  const [items, setItems] = useState<LineItem[]>(
    doc?.lineItems?.length ? doc.lineItems.map(calcItem) : [newItem()]
  );
  const [notes, setNotes] = useState(doc?.notes || '');
  const [terms, setTerms] = useState(doc?.terms || DEFAULT_TERMS);
  const [validUntil, setValidUntil] = useState(doc?.validUntil ? doc.validUntil.split('T')[0] : '');
  const [dueDate, setDueDate] = useState(doc?.dueDate ? doc.dueDate.split('T')[0] : '');
  const [saving, setSaving] = useState(false);
  const [activePanel, setActivePanel] = useState<'form' | 'preview'>('form');

  // Auto-generate document number for new docs
  React.useEffect(() => {
    if (!doc) {
      fetch(`/api/documents/next-number?type=${type}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
        .then(r => r.json()).then(d => setDocNumber(d.documentNumber)).catch(() => {});
    }
  }, [type, doc]);

  // Auto-populate from selected deal
  React.useEffect(() => {
    if (!dealId || doc) return; // only for new docs
    const deal = deals.find(d => d.id === dealId);
    if (!deal) return;

    // Auto-set client from deal
    if ((deal as any).clientId) setClientId((deal as any).clientId);

    // Auto-set subject from deal title
    if ((deal as any).title) setSubject((deal as any).title);

    // Auto-set currency from deal
    if ((deal as any).currency) setCurrency((deal as any).currency);

    // Build line items from deal value
    const dealTypeLabel = DEAL_TYPE_LABELS[(deal as any).dealType] || (deal as any).dealType || 'Service';
    const unitPrice = parseFloat((deal as any).finalPrice || (deal as any).dealValue || (deal as any).offerPrice || '0');
    if (unitPrice > 0) {
      setItems([calcItem({ id: Date.now().toString(), description: `${dealTypeLabel} — ${(deal as any).title}`, quantity: 1, unitPrice, vatRate: DEFAULT_VAT })]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealId]);

  const totals = useMemo(() => calcTotals(items), [items]);

  function updateItem(id: string, field: keyof LineItem, value: string | number) {
    setItems(prev => prev.map(it => it.id === id ? calcItem({ ...it, [field]: value }) : it));
  }
  function removeItem(id: string) { setItems(prev => prev.filter(i => i.id !== id)); }
  function addItem() { setItems(prev => [...prev, newItem()]); }

  async function save() {
    if (!docNumber.trim()) { toast.error('Document number is required'); return; }
    setSaving(true);
    try {
      const payload = {
        documentType: type,
        branchId: branchId || null,
        clientId: clientId || null,
        dealId: dealId || null,
        status,
        documentNumber: docNumber,
        subject,
        lineItems: items,
        subtotal: totals.subtotal.toFixed(2),
        vatTotal: totals.vatTotal.toFixed(2),
        grandTotal: totals.grandTotal.toFixed(2),
        currency,
        notes: notes || null,
        terms: terms || null,
        validUntil: validUntil ? new Date(validUntil).toISOString() : null,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      };
      const url = doc ? `/api/documents/${doc.id}` : '/api/documents';
      const method = doc ? 'PUT' : 'POST';
      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(payload),
      });
      if (!r.ok) throw new Error('Failed');
      toast.success(doc ? 'Document updated' : 'Document created');
      onSaved();
    } catch {
      toast.error('Failed to save document');
    } finally {
      setSaving(false);
    }
  }

  const selectedBranch = branches.find(b => b.id === branchId) || null;
  const selectedClient = clients.find(c => c.id === clientId) || null;
  const selectedDeal = deals.find(d => d.id === dealId) || null;

  const previewDoc: DocumentRecord = {
    id: doc?.id || 'preview',
    organizationId: '',
    branchId, dealId, clientId,
    documentType: type,
    status,
    documentNumber: docNumber,
    subject,
    lineItems: items,
    subtotal: totals.subtotal.toFixed(2),
    vatTotal: totals.vatTotal.toFixed(2),
    grandTotal: totals.grandTotal.toFixed(2),
    currency,
    notes,
    terms,
    validUntil,
    dueDate,
    createdAt: doc?.createdAt || new Date().toISOString(),
  };

  const accentColor = DOC_COLORS[type];

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '20px' }}>
      <div style={{ background: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)', borderRadius: '12px', boxShadow: '0 24px 64px rgba(0,0,0,0.5)', width: '100%', maxWidth: '1100px', display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 40px)', overflow: 'hidden' }}>
        {/* Modal Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid var(--theme-border)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '18px', fontWeight: 700, color: 'var(--theme-text-primary)' }}>
              {doc ? 'Edit' : 'New'} Document
            </span>
            {/* Type selector — only show types this role can create */}
            {allowedTypes.map(t => (
              <button key={t} onClick={() => setType(t)} style={{
                padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', border: 'none',
                background: type === t ? DOC_COLORS[t] : 'var(--theme-bg-tertiary)',
                color: type === t ? '#fff' : 'var(--theme-text-muted)',
              }}>{DOC_LABELS[t]}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {/* Panel toggle */}
            <div style={{ display: 'flex', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--theme-border)' }}>
              {(['form', 'preview'] as const).map(p => (
                <button key={p} onClick={() => setActivePanel(p)} style={{
                  padding: '6px 14px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', border: 'none',
                  background: activePanel === p ? accentColor : 'transparent',
                  color: activePanel === p ? '#fff' : 'var(--theme-text-muted)',
                }}>{p === 'form' ? 'Edit' : 'Preview'}</button>
              ))}
            </div>
            <button onClick={onClose} style={{ padding: '6px', borderRadius: '6px', border: 'none', background: 'var(--theme-bg-tertiary)', cursor: 'pointer', color: 'var(--theme-text-muted)', display: 'flex' }}><X size={16} /></button>
          </div>
        </div>

        {/* Modal Body — two panels */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Left: Form */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '24px', display: activePanel === 'form' ? 'block' : 'none' }}>
            {/* Row 1: Number, Branch, Status */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '20px' }}>
              <FormField label="Document Number">
                <input value={docNumber} onChange={e => setDocNumber(e.target.value)} placeholder="e.g. QUO-2026-001" style={inputStyle} />
              </FormField>
              <FormField label="Status">
                <select value={status} onChange={e => setStatus(e.target.value)} style={inputStyle}>
                  {['draft', 'sent', 'accepted', 'rejected', 'paid'].map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                </select>
              </FormField>
              <FormField label="Currency">
                <select value={currency} onChange={e => setCurrency(e.target.value)} style={inputStyle}>
                  {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </FormField>
            </div>

            {/* Row 2: Branch, Client, Deal */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', marginBottom: '20px' }}>
              <FormField label="Branch (for branding)">
                <SearchSelect
                  value={branchId}
                  onChange={setBranchId}
                  placeholder="— Select Branch —"
                  options={branches.map(b => ({ value: b.id, label: b.name, sub: (b as any).industry || '' }))}
                />
              </FormField>
              <FormField label="Client">
                <SearchSelect
                  value={clientId}
                  onChange={setClientId}
                  placeholder="— Select Client —"
                  options={clients.map(c => ({ value: c.id, label: c.name, sub: (c as any).company || (c as any).email || '' }))}
                />
              </FormField>
              <FormField label="Deal (optional)">
                <SearchSelect
                  value={dealId}
                  onChange={setDealId}
                  placeholder="— No Deal —"
                  options={deals.map(d => ({ value: d.id, label: (d as any).title || d.id.slice(0, 8), sub: (d as any).dealType ? DEAL_TYPE_LABELS[(d as any).dealType] || (d as any).dealType : '' }))}
                />
              </FormField>
            </div>

            {/* Subject */}
            <FormField label="Subject / Title" style={{ marginBottom: '20px' }}>
              <input value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Supply of Plumbing Materials" style={inputStyle} />
            </FormField>

            {/* Dates */}
            {type === 'quotation' && (
              <FormField label="Valid Until" style={{ marginBottom: '20px' }}>
                <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} style={inputStyle} />
              </FormField>
            )}
            {type === 'invoice' && (
              <FormField label="Due Date" style={{ marginBottom: '20px' }}>
                <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} style={inputStyle} />
              </FormField>
            )}

            {/* Line Items */}
            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: '10px' }}>Line Items</div>
              <div style={{ border: '1px solid var(--theme-border)', borderRadius: '8px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: 'var(--theme-bg-tertiary)' }}>
                      {['Description', 'Qty', 'Unit Price', 'VAT %', 'VAT Amt', 'Total', ''].map(h => (
                        <th key={h} style={{ padding: '8px 10px', fontSize: '11px', fontWeight: 600, color: 'var(--theme-text-muted)', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={item.id} style={{ borderTop: '1px solid var(--theme-border)' }}>
                        <td style={{ padding: '6px 8px', width: '30%' }}>
                          <input value={item.description} onChange={e => updateItem(item.id, 'description', e.target.value)} placeholder="Description" style={{ ...inputStyle, fontSize: '12px', padding: '5px 8px' }} />
                        </td>
                        <td style={{ padding: '6px 8px', width: '8%' }}>
                          <input type="number" min="0" step="1" value={item.quantity} onChange={e => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)} style={{ ...inputStyle, fontSize: '12px', padding: '5px 8px', width: '100%' }} />
                        </td>
                        <td style={{ padding: '6px 8px', width: '15%' }}>
                          <input type="number" min="0" step="0.01" value={item.unitPrice} onChange={e => updateItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)} style={{ ...inputStyle, fontSize: '12px', padding: '5px 8px', width: '100%' }} />
                        </td>
                        <td style={{ padding: '6px 8px', width: '8%' }}>
                          <input type="number" min="0" max="100" step="0.5" value={item.vatRate} onChange={e => updateItem(item.id, 'vatRate', parseFloat(e.target.value) || 0)} style={{ ...inputStyle, fontSize: '12px', padding: '5px 8px', width: '100%' }} />
                        </td>
                        <td style={{ padding: '6px 8px', width: '14%', fontSize: '12px', color: 'var(--theme-text-muted)', textAlign: 'right' }}>
                          {currency} {item.vatAmount.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px 8px', width: '14%', fontSize: '12px', fontWeight: 700, color: 'var(--theme-text-primary)', textAlign: 'right' }}>
                          {currency} {item.total.toFixed(2)}
                        </td>
                        <td style={{ padding: '6px 8px', width: '5%' }}>
                          <button onClick={() => removeItem(item.id)} style={{ width: '24px', height: '24px', borderRadius: '4px', border: 'none', background: '#ef444418', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={12} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ padding: '8px 12px', borderTop: '1px solid var(--theme-border)' }}>
                  <button onClick={addItem} style={{ fontSize: '12px', color: accentColor, background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Plus size={14} /> Add Line Item
                  </button>
                </div>
              </div>

              {/* Totals */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '12px' }}>
                <div style={{ width: '280px' }}>
                  {[
                    { label: 'Subtotal', value: totals.subtotal },
                    { label: 'VAT', value: totals.vatTotal },
                    { label: 'Grand Total', value: totals.grandTotal, bold: true },
                  ].map(row => (
                    <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--theme-border)', fontSize: row.bold ? '15px' : '13px', fontWeight: row.bold ? 700 : 400, color: row.bold ? 'var(--theme-text-primary)' : 'var(--theme-text-muted)' }}>
                      <span>{row.label}</span>
                      <span>{currency} {row.value.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Notes & Terms */}
            <FormField label="Notes" style={{ marginBottom: '16px' }}>
              <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Additional notes to the client…" style={{ ...inputStyle, resize: 'vertical', lineHeight: '1.5' }} />
            </FormField>
            <FormField label="Terms & Conditions" style={{ marginBottom: '16px' }}>
              <textarea value={terms} onChange={e => setTerms(e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical', lineHeight: '1.5' }} />
            </FormField>
          </div>

          {/* Right: Preview */}
          <div style={{ flex: 1, overflowY: 'auto', background: '#f5f5f5', padding: '24px', display: activePanel === 'preview' ? 'block' : 'none' }}>
            <LivePreview doc={previewDoc} branch={selectedBranch} client={selectedClient} deal={selectedDeal} />
          </div>
        </div>

        {/* Modal Footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', padding: '16px 24px', borderTop: '1px solid var(--theme-border)', flexShrink: 0 }}>
          <button onClick={onClose} style={{ padding: '9px 20px', borderRadius: '7px', border: '1px solid var(--theme-border)', background: 'transparent', color: 'var(--theme-text-muted)', cursor: 'pointer', fontSize: '13px' }}>Cancel</button>
          <button onClick={() => { setActivePanel(activePanel === 'form' ? 'preview' : 'form'); }} style={{ padding: '9px 20px', borderRadius: '7px', border: `1px solid ${accentColor}`, background: `${accentColor}18`, color: accentColor, cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
            {activePanel === 'form' ? <><Eye size={14} style={{ display: 'inline', marginRight: '6px' }} />Preview</> : <><Edit size={14} style={{ display: 'inline', marginRight: '6px' }} />Edit</>}
          </button>
          <button onClick={save} disabled={saving} style={{ padding: '9px 24px', borderRadius: '7px', border: 'none', background: accentColor, color: '#fff', cursor: saving ? 'not-allowed' : 'pointer', fontSize: '13px', fontWeight: 600, opacity: saving ? 0.7 : 1 }}>
            {saving ? 'Saving…' : doc ? 'Save Changes' : 'Create Document'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Live Preview ─────────────────────────────────────────────────────────────

function LivePreview({ doc, branch, client, deal }: { doc: DocumentRecord; branch: Branch | null; client: Client | null; deal: Deal | null }) {
  const color = branch?.primaryColor || DOC_COLORS[doc.documentType] || '#2563eb';
  const curr = doc.currency || 'AED';
  const items: LineItem[] = Array.isArray(doc.lineItems) ? doc.lineItems : [];
  const today = new Date(doc.createdAt).toLocaleDateString('en-AE', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div style={{ background: '#fff', borderRadius: '8px', padding: '32px', boxShadow: '0 2px 12px rgba(0,0,0,0.08)', fontFamily: "'Segoe UI', Arial, sans-serif", color: '#222', minHeight: '400px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
        <div>
          {branch?.logo
            ? <img src={branch.logo} alt={branch.name} style={{ maxHeight: '50px', maxWidth: '140px', objectFit: 'contain' }} />
            : <div style={{ fontSize: '18px', fontWeight: 700, color }}>{branch?.name || 'Al Basel Group'}</div>
          }
          <div style={{ fontSize: '11px', color: '#888', lineHeight: '1.6', marginTop: '4px' }}>
            {branch?.address && <div>{branch.address}</div>}
            {branch?.phone && <div>Tel: {branch.phone}</div>}
            {branch?.website && <div>{branch.website}</div>}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '22px', fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '1px' }}>{DOC_LABELS[doc.documentType]}</div>
          <div style={{ fontSize: '13px', color: '#888', marginTop: '2px' }}>{doc.documentNumber}</div>
          <div style={{ fontSize: '12px', color: '#666', marginTop: '2px' }}>Date: {today}</div>
        </div>
      </div>

      {/* Color bar */}
      <div style={{ height: '3px', background: color, borderRadius: '2px', marginBottom: '20px' }} />

      {/* Bill To / Deal */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color, letterSpacing: '0.8px', marginBottom: '6px' }}>
            {doc.documentType === 'maintenance_invoice' ? 'Maintenance Partner' : 'Bill To'}
          </div>
          {client ? (
            <div>
              <div style={{ fontWeight: 600, fontSize: '14px' }}>{client.name}</div>
              {client.company && <div style={{ fontSize: '12px', color: '#666' }}>{client.company}</div>}
              {client.email && <div style={{ fontSize: '12px', color: '#666' }}>{client.email}</div>}
            </div>
          ) : <div style={{ color: '#ccc', fontStyle: 'italic', fontSize: '12px' }}>No client selected</div>}
        </div>
        {doc.subject && (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color, letterSpacing: '0.8px', marginBottom: '6px' }}>Subject</div>
            <div style={{ fontSize: '13px', fontWeight: 600 }}>{doc.subject}</div>
          </div>
        )}
      </div>

      {/* Line Items */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px' }}>
        <thead>
          <tr style={{ background: color }}>
            {['Description', 'Qty', 'Unit Price', 'VAT%', 'VAT Amt', 'Total'].map(h => (
              <th key={h} style={{ padding: '8px 10px', fontSize: '11px', color: '#fff', fontWeight: 600, textAlign: 'left' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.length === 0
            ? <tr><td colSpan={6} style={{ padding: '16px', textAlign: 'center', color: '#ccc', fontStyle: 'italic', fontSize: '12px' }}>No items</td></tr>
            : items.map((item, i) => (
              <tr key={item.id} style={{ background: i % 2 ? '#f9f9f9' : '#fff', borderBottom: '1px solid #f0f0f0' }}>
                <td style={{ padding: '7px 10px', fontSize: '12px', color: '#333' }}>{item.description || '—'}</td>
                <td style={{ padding: '7px 10px', fontSize: '12px', color: '#444', textAlign: 'center' }}>{item.quantity}</td>
                <td style={{ padding: '7px 10px', fontSize: '12px', color: '#444', textAlign: 'right' }}>{curr} {Number(item.unitPrice).toFixed(2)}</td>
                <td style={{ padding: '7px 10px', fontSize: '12px', color: '#444', textAlign: 'center' }}>{item.vatRate}%</td>
                <td style={{ padding: '7px 10px', fontSize: '12px', color: '#555', textAlign: 'right' }}>{curr} {Number(item.vatAmount).toFixed(2)}</td>
                <td style={{ padding: '7px 10px', fontSize: '12px', fontWeight: 700, color: '#111', textAlign: 'right' }}>{curr} {Number(item.total).toFixed(2)}</td>
              </tr>
            ))
          }
        </tbody>
      </table>

      {/* Totals */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
        <div style={{ width: '240px' }}>
          {[
            { label: 'Subtotal', value: Number(doc.subtotal || 0) },
            { label: 'VAT', value: Number(doc.vatTotal || 0) },
          ].map(row => (
            <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 10px', fontSize: '12px', color: '#666' }}>
              <span>{row.label}</span>
              <span>{curr} {row.value.toFixed(2)}</span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', fontSize: '14px', fontWeight: 700, color: '#fff', background: color, borderRadius: '4px', marginTop: '4px' }}>
            <span>Grand Total</span>
            <span>{curr} {Number(doc.grandTotal || 0).toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Notes & Terms */}
      {doc.notes && (
        <div style={{ padding: '12px', background: '#f9f9f9', borderLeft: `3px solid ${color}`, borderRadius: '4px', marginBottom: '10px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color, marginBottom: '4px' }}>Notes</div>
          <div style={{ fontSize: '12px', color: '#555' }}>{doc.notes}</div>
        </div>
      )}
      {doc.terms && (
        <div style={{ padding: '12px', background: '#f9f9f9', borderLeft: `3px solid ${color}`, borderRadius: '4px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color, marginBottom: '4px' }}>Terms &amp; Conditions</div>
          <div style={{ fontSize: '12px', color: '#555' }}>{doc.terms}</div>
        </div>
      )}

      {/* Footer */}
      <div style={{ marginTop: '32px', paddingTop: '16px', borderTop: '1px solid #eee', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div style={{ fontSize: '12px', color: '#aaa' }}>
          <span style={{ color, fontWeight: 600 }}>{branch?.name || 'Al Basel Group'}</span> — Thank you for your business.
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ width: '120px', borderTop: '1px solid #ccc', marginLeft: 'auto', paddingTop: '4px', fontSize: '10px', color: '#aaa' }}>Authorized Signature</div>
        </div>
      </div>
    </div>
  );
}

// ─── Preview Modal ────────────────────────────────────────────────────────────

function PreviewModal({ doc, branch, client, deal, onClose, onPrint, onSend }: {
  doc: DocumentRecord; branch: Branch | null; client: Client | null; deal: Deal | null;
  onClose: () => void; onPrint: () => void; onSend: () => void;
}) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
      <div style={{ background: 'var(--theme-bg-secondary)', borderRadius: '12px', width: '820px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--theme-border)' }}>
          <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--theme-text-primary)' }}>
            Preview — {DOC_LABELS[doc.documentType]} {doc.documentNumber}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={onSend} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 16px', borderRadius: '7px', border: 'none', background: '#2563eb', color: '#fff', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
              <Mail size={14} /> Send Email
            </button>
            <button onClick={onPrint} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 16px', borderRadius: '7px', border: 'none', background: '#10b981', color: '#fff', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
              <Printer size={14} /> Download PDF
            </button>
            <button onClick={onClose} style={{ padding: '7px', borderRadius: '7px', border: 'none', background: 'var(--theme-bg-tertiary)', color: 'var(--theme-text-muted)', cursor: 'pointer', display: 'flex' }}><X size={16} /></button>
          </div>
        </div>
        <div style={{ overflowY: 'auto', padding: '24px', background: '#f5f5f5' }}>
          <LivePreview doc={doc} branch={branch} client={client} deal={deal} />
        </div>
      </div>
    </div>
  );
}

// ─── Send Email Modal ─────────────────────────────────────────────────────────

function SendEmailModal({ doc, branch, client, deal, onClose, onSent }: {
  doc: DocumentRecord; branch: Branch | null; client: Client | null; deal: Deal | null;
  onClose: () => void; onSent: () => void;
}) {
  const [toEmail, setToEmail] = useState(client?.email || '');
  const [toName, setToName] = useState(client?.name || '');
  const [emailBody, setEmailBody] = useState(
    `Dear ${client?.name || 'Sir/Madam'},\n\nPlease find attached the ${DOC_LABELS[doc.documentType]} ${doc.documentNumber}${doc.subject ? ' for ' + doc.subject : ''}.\n\nPlease review and revert at your earliest convenience.\n\nBest regards,\n${branch?.name || 'Al Basel Group'}`
  );
  const [sending, setSending] = useState(false);

  async function send() {
    if (!toEmail) { toast.error('Recipient email is required'); return; }
    setSending(true);
    try {
      const r = await fetch(`/api/documents/${doc.id}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ toEmail, toName, emailBody }),
      });
      if (!r.ok) { const e = await r.json(); throw new Error(e.message || 'Failed'); }
      toast.success('Document sent successfully!');
      onSent();
    } catch (e: any) {
      toast.error(e.message || 'Failed to send email');
    } finally {
      setSending(false);
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
      <div style={{ background: 'var(--theme-bg-secondary)', borderRadius: '12px', width: '520px', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid var(--theme-border)' }}>
          <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--theme-text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Mail size={18} style={{ color: '#2563eb' }} /> Send {DOC_LABELS[doc.documentType]}
          </div>
          <button onClick={onClose} style={{ padding: '6px', borderRadius: '6px', border: 'none', background: 'var(--theme-bg-tertiary)', cursor: 'pointer', display: 'flex', color: 'var(--theme-text-muted)' }}><X size={16} /></button>
        </div>
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <FormField label="Recipient Email *">
            <input type="email" value={toEmail} onChange={e => setToEmail(e.target.value)} placeholder="client@example.com" style={inputStyle} />
          </FormField>
          <FormField label="Recipient Name">
            <input value={toName} onChange={e => setToName(e.target.value)} placeholder="Client Name" style={inputStyle} />
          </FormField>
          <FormField label="Email Message">
            <textarea value={emailBody} onChange={e => setEmailBody(e.target.value)} rows={7} style={{ ...inputStyle, resize: 'vertical', lineHeight: '1.6' }} />
          </FormField>
          <div style={{ padding: '10px 14px', background: '#2563eb18', borderRadius: '6px', fontSize: '12px', color: '#3b82f6' }}>
            The document content will be included in the email body.
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '16px 24px', borderTop: '1px solid var(--theme-border)' }}>
          <button onClick={onClose} style={{ padding: '8px 18px', borderRadius: '7px', border: '1px solid var(--theme-border)', background: 'transparent', color: 'var(--theme-text-muted)', cursor: 'pointer', fontSize: '13px' }}>Cancel</button>
          <button onClick={send} disabled={sending} style={{ padding: '8px 24px', borderRadius: '7px', border: 'none', background: '#2563eb', color: '#fff', cursor: sending ? 'not-allowed' : 'pointer', fontSize: '13px', fontWeight: 600, opacity: sending ? 0.7 : 1 }}>
            {sending ? 'Sending…' : 'Send Document'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── FormField helper ─────────────────────────────────────────────────────────

// ─── Searchable Select ────────────────────────────────────────────────────────

interface SearchSelectOption { value: string; label: string; sub?: string; }

function SearchSelect({
  value, onChange, options, placeholder = '— Select —',
}: {
  value: string;
  onChange: (v: string) => void;
  options: SearchSelectOption[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return q ? options.filter(o => o.label.toLowerCase().includes(q) || (o.sub || '').toLowerCase().includes(q)) : options;
  }, [query, options]);

  const selected = options.find(o => o.value === value);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div
        onClick={() => { setOpen(v => !v); setQuery(''); }}
        style={{
          ...inputStyle,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          cursor: 'pointer', userSelect: 'none', minHeight: '34px',
        }}
      >
        <span style={{ color: selected ? 'var(--theme-text-primary)' : 'var(--theme-text-muted)', fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={14} style={{ flexShrink: 0, color: 'var(--theme-text-muted)', marginLeft: '6px', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </div>
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 9999,
          background: 'var(--theme-bg-secondary)', border: '1px solid var(--theme-border)',
          borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.3)', overflow: 'hidden',
        }}>
          <div style={{ padding: '8px' }}>
            <input
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search…"
              onClick={e => e.stopPropagation()}
              style={{ ...inputStyle, fontSize: '12px', padding: '6px 8px' }}
            />
          </div>
          <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
            {value && (
              <div
                onClick={() => { onChange(''); setOpen(false); setQuery(''); }}
                style={{ padding: '8px 12px', fontSize: '12px', color: 'var(--theme-text-muted)', cursor: 'pointer', borderBottom: '1px solid var(--theme-border)', fontStyle: 'italic' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--theme-bg-tertiary)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                {placeholder}
              </div>
            )}
            {filtered.length === 0
              ? <div style={{ padding: '12px', fontSize: '12px', color: 'var(--theme-text-muted)', textAlign: 'center' }}>No results</div>
              : filtered.map(opt => (
                <div
                  key={opt.value}
                  onClick={() => { onChange(opt.value); setOpen(false); setQuery(''); }}
                  style={{
                    padding: '8px 12px', cursor: 'pointer',
                    background: opt.value === value ? 'var(--theme-bg-active)' : 'transparent',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--theme-bg-tertiary)')}
                  onMouseLeave={e => (e.currentTarget.style.background = opt.value === value ? 'var(--theme-bg-active)' : 'transparent')}
                >
                  <div style={{ fontSize: '13px', color: 'var(--theme-text-primary)', fontWeight: opt.value === value ? 600 : 400 }}>{opt.label}</div>
                  {opt.sub && <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '1px' }}>{opt.sub}</div>}
                </div>
              ))
            }
          </div>
        </div>
      )}
    </div>
  );
}

function FormField({ label, children, style }: { label: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={style}>
      <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--theme-text-muted)', display: 'block', marginBottom: '5px' }}>{label}</label>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '6px',
  border: '1px solid var(--theme-border)',
  background: 'var(--theme-bg-primary)',
  color: 'var(--theme-text-primary)',
  fontSize: '13px',
  outline: 'none',
  boxSizing: 'border-box',
};
