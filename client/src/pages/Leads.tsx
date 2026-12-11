import React, { useState, useEffect, useMemo } from 'react';
import { useApiOptimized as useApi, apiCallOptimized as apiCall } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import { useCurrency } from '../contexts/CurrencyContext';
import toast from 'react-hot-toast';
import { Plus, X, ChevronRight, Save, AlertCircle, Users, Flame, CheckCircle, XCircle, ArrowRight } from 'lucide-react';
import {
  PROPERTY_TYPE_OPTIONS,
  PURPOSE_OPTIONS,
  TIMELINE_OPTIONS,
  FINANCE_TYPE_OPTIONS,
  LOST_REASON_LABELS,
  INDUSTRY_CONFIG,
  INDUSTRY_ORDER,
  type IndustryKey,
} from '@shared/schema';

const LEGACY_DEAL_TYPES: Record<string, string> = {
  secondary_sale: 'Secondary Sale',
  secondary_rental: 'Secondary Rental',
};

// Flat map of ALL deal type keys → labels across all industries (for display of legacy/unknown types)
const ALL_DEAL_TYPE_LABELS: Record<string, string> = {
  ...Object.values(INDUSTRY_CONFIG).reduce((acc, cfg) => ({ ...acc, ...cfg.dealTypes }), {} as Record<string, string>),
  ...LEGACY_DEAL_TYPES,
};

const STAGES: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  no_answer: 'No Answer',
  follow_up: 'Follow-Up',
  qualified: 'Qualified',
  not_interested: 'Not Interested',
};

const LEGACY_STAGES: Record<string, string> = {
  new_inquiry: 'New Inquiry',
  won: 'Won',
  lost: 'Lost',
};

const ALL_STAGE_LABELS: Record<string, string> = { ...STAGES, ...LEGACY_STAGES };

const STAGE_COLORS: Record<string, { bg: string; color: string }> = {
  new: { bg: 'hsl(var(--info-subtle))', color: 'hsl(var(--info-text))' },
  contacted: { bg: 'rgba(138,180,248,0.15)', color: '#8ab4f8' },
  no_answer: { bg: 'rgba(251,191,36,0.15)', color: '#fbbf24' },
  follow_up: { bg: 'rgba(251,146,60,0.15)', color: '#fb923c' },
  qualified: { bg: 'hsl(var(--warning-subtle))', color: 'hsl(var(--warning-text))' },
  not_interested: { bg: 'rgba(239,68,68,0.15)', color: '#ef4444' },
  new_inquiry: { bg: 'hsl(var(--info-subtle))', color: 'hsl(var(--info-text))' },
  won: { bg: 'hsl(var(--success-subtle))', color: 'hsl(var(--success-text))' },
  lost: { bg: 'hsl(var(--error-subtle))', color: 'hsl(var(--error-text))' },
};

const TEMP_COLORS: Record<string, string> = {
  hot: '#ef4444',
  warm: '#f97316',
  cold: '#3b82f6',
};

function formatBudgetRange(lead: any, formatCurrency: (v: number, c: string) => string): string {
  const currency = lead.clientCurrency || 'USD';
  if (lead.budgetMin || lead.budgetMax) {
    const min = lead.budgetMin ? formatCurrency(parseFloat(lead.budgetMin), currency) : '';
    const max = lead.budgetMax ? formatCurrency(parseFloat(lead.budgetMax), currency) : '';
    if (min && max) return `${min} – ${max}`;
    if (min) return `From ${min}`;
    if (max) return `Up to ${max}`;
  }
  if (lead.budget) {
    return formatCurrency(parseFloat(lead.budget), currency);
  }
  return '—';
}

function formatBeds(lead: any): string {
  if (lead.bedsMin != null || lead.bedsMax != null) {
    const min = lead.bedsMin != null ? lead.bedsMin : '';
    const max = lead.bedsMax != null ? lead.bedsMax : '';
    if (min !== '' && max !== '') return `${min}–${max}`;
    if (min !== '') return `${min}+`;
    if (max !== '') return `Up to ${max}`;
  }
  if (lead.bedsRequired != null) return String(lead.bedsRequired);
  return '—';
}

function formatAreas(lead: any): string {
  if (lead.areaPreferenceIds && lead.areaPreferenceIds.length > 0) {
    const shown = lead.areaPreferenceIds.slice(0, 2);
    const more = lead.areaPreferenceIds.length - 2;
    return shown.join(', ') + (more > 0 ? ` +${more}` : '');
  }
  if (lead.areaPreference) return lead.areaPreference;
  return '—';
}

const Leads: React.FC = () => {
  const { token } = useAuth();
  const { formatCurrency } = useCurrency();

  const { data: leads, loading, refetch } = useApi<any[]>('/api/leads');
  const { data: clients } = useApi<any[]>('/api/crm/clients');
  const { data: users } = useApi<any[]>('/api/users');

  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [showCc, setShowCc] = useState(false);

  const assignLead = async (leadId: string, assignedUserId: string) => {
    if (!assignedUserId) return;
    try {
      const res: any = await apiCall(`/api/leads/${leadId}`, { method: 'PATCH' as any, body: { assignedUserId }, token: token! });
      toast.success('Lead assigned');
      reportAssignmentEmail(res?.assignmentEmail);
      refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to assign the lead');
    }
  };
  const [formData, setFormData] = useState({
    clientId: '',
    industry: 'real_estate' as IndustryKey,
    dealType: 'secondary',
    stage: 'new',
    temperature: 'cold',
    assignedUserId: '',
    source: '',
  });

  useEffect(() => {
    if (!showModal) {
      setFormData({
        clientId: '',
        industry: 'real_estate' as IndustryKey,
        dealType: 'secondary',
        stage: 'new',
        temperature: 'cold',
        assignedUserId: '',
        source: '',
      });
    }
  }, [showModal]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.clientId) {
      toast.error('Please select a client');
      return;
    }
    setIsSubmitting(true);
    try {
      const created: any = await apiCall('/api/leads', {
        method: 'POST',
        body: formData,
        token: token!,
      });
      toast.success('Lead created successfully');
      setShowModal(false);
      reportAssignmentEmail(created?.assignmentEmail);
      refetch();
    } catch (error: any) {
      if (error.message?.includes('409') || error.message?.includes('conflict') || error.message?.includes('already exists')) {
        toast.error(error.message);
      } else {
        toast.error(error.message || 'Failed to create lead');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedLead = selectedLeadId && leads ? leads.find((l: any) => l.id === selectedLeadId) : null;

  const leadsSummary = useMemo(() => {
    if (!leads) return { total: 0, hot: 0, warm: 0, cold: 0, qualified: 0, notInterested: 0 };
    let hot = 0, warm = 0, cold = 0, qualified = 0, notInterested = 0;
    leads.forEach((l: any) => {
      if (l.temperature === 'hot') hot++;
      else if (l.temperature === 'warm') warm++;
      else cold++;
      if (l.stage === 'qualified') qualified++;
      if (l.stage === 'not_interested') notInterested++;
    });
    return { total: leads.length, hot, warm, cold, qualified, notInterested };
  }, [leads]);

  const selectStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 12px',
    backgroundColor: 'hsl(var(--surface-raised))',
    border: '1px solid hsl(var(--border))',
    borderRadius: 'var(--radius)',
    fontSize: '14px',
    color: 'hsl(var(--text-primary))',
    outline: 'none',
    appearance: 'none',
    cursor: 'pointer',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '14px',
    fontWeight: 500,
    color: 'hsl(var(--text-primary))',
    marginBottom: '6px',
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#000000' }}>
      <header style={{ padding: '24px 32px 16px', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#ffffff', margin: 0 }}>Leads</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'rgba(129,140,248,0.1)', border: '1px solid rgba(129,140,248,0.2)' }}>
              <span style={{ fontSize: '7px', fontWeight: 700, color: '#818cf8', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                {leads?.length || 0} LEADS
              </span>
            </div>
            <p style={{ fontSize: '10px', color: '#52525b', fontWeight: 500, marginLeft: '8px' }}>
              Pipeline qualification tracker.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => setShowCc(true)}
            style={{ padding: '8px 16px', backgroundColor: 'transparent', color: '#ffffff', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer' }}
          >
            Email CC
          </button>
          <button
            onClick={() => setShowModal(true)}
            style={{ padding: '8px 16px', backgroundColor: '#ffffff', color: '#000000', border: 'none', borderRadius: '8px', fontSize: '8px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Plus size={12} /> New Lead
          </button>
          </div>
        </div>
      </header>

      {/* Summary Stats — flat strip */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--theme-border-subtle)' }}>
        <div style={{ flex: 1, padding: '16px 24px', borderRight: '1px solid var(--theme-border-subtle)' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>TOTAL LEADS</div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', marginTop: '4px' }}>{leadsSummary.total}</div>
        </div>
        <div style={{ flex: 1, padding: '16px 24px', borderRight: '1px solid var(--theme-border-subtle)' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>HOT LEADS</div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: '#ef4444', marginTop: '4px' }}>{leadsSummary.hot}</div>
          <div style={{ fontSize: '11px', color: 'var(--theme-text-muted)', marginTop: '2px' }}>{leadsSummary.warm} warm · {leadsSummary.cold} cold</div>
        </div>
        <div style={{ flex: 1, padding: '16px 24px', borderRight: '1px solid var(--theme-border-subtle)' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>QUALIFIED</div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: '#22c55e', marginTop: '4px' }}>{leadsSummary.qualified}</div>
        </div>
        <div style={{ flex: 1, padding: '16px 24px' }}>
          <div style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--theme-text-dim)' }}>NOT INTERESTED</div>
          <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-muted)', marginTop: '4px' }}>{leadsSummary.notInterested}</div>
        </div>
      </div>

      <div style={{ padding: '20px 32px' }}>

      <div style={{
        backgroundColor: 'hsl(var(--surface-raised))',
        border: '1px solid hsl(var(--border))',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
      }}>
        {loading ? (
          <div style={{ padding: '48px', textAlign: 'center', color: 'hsl(var(--text-secondary))' }}>
            Loading leads...
          </div>
        ) : !leads || leads.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: 'hsl(var(--text-secondary))' }}>
            No leads yet. Click "+ New Lead" to get started.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ backgroundColor: 'hsl(var(--surface-active))' }}>
                <tr>
                  {['Client Name', 'Phone', 'Deal Type', 'Stage', 'Source', 'Assigned Agent', 'Budget', 'Beds', 'Areas'].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: '12px 16px',
                        textAlign: 'left',
                        fontSize: '12px',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: 'hsl(var(--text-secondary))',
                        borderBottom: '1px solid hsl(var(--border))',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {leads.map((lead: any) => (
                  <tr
                    key={lead.id}
                    style={{
                      transition: 'background-color 0.1s ease',
                      cursor: 'pointer',
                    }}
                    onClick={() => setSelectedLeadId(lead.id)}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = 'hsl(var(--surface-hover))'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'; }}
                  >
                    <td style={{ padding: '12px 16px', fontSize: '14px', color: 'hsl(var(--text-primary))', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        {lead.clientName || '—'}
                        <ChevronRight size={14} style={{ color: 'hsl(var(--text-muted))' }} />
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '14px', color: 'hsl(var(--text-secondary))', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                      {lead.clientPhone || '—'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '14px', borderBottom: '1px solid hsl(var(--border-subtle))', color: 'hsl(var(--text-primary))' }}>
                      {ALL_DEAL_TYPE_LABELS[lead.dealType] || lead.dealType}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '14px', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: '2px 8px',
                            borderRadius: 'var(--radius)',
                            fontSize: '11px',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            letterSpacing: '0.02em',
                            backgroundColor: STAGE_COLORS[lead.stage]?.bg || 'hsl(var(--surface-active))',
                            color: STAGE_COLORS[lead.stage]?.color || 'hsl(var(--text-primary))',
                          }}
                        >
                          {ALL_STAGE_LABELS[lead.stage] || lead.stage}
                        </span>
                        <span
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: TEMP_COLORS[lead.temperature] || TEMP_COLORS.cold,
                            flexShrink: 0,
                          }}
                          title={lead.temperature}
                        />
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '14px', color: 'hsl(var(--text-secondary))', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                      {lead.source || '—'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '14px', color: 'hsl(var(--text-secondary))', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                      <select
                        aria-label={`Assign ${lead.clientName || 'lead'}`}
                        value={lead.assignedUserId || ''}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => assignLead(lead.id, e.target.value)}
                        style={{ maxWidth: '170px', padding: '6px 8px', background: 'hsl(var(--surface-raised))', color: 'hsl(var(--text-primary))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)', fontSize: '13px', cursor: 'pointer' }}
                      >
                        <option value="" disabled>Assign to...</option>
                        {(users || []).map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </select>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '14px', color: 'hsl(var(--text-primary))', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                      {formatBudgetRange(lead, formatCurrency)}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '14px', color: 'hsl(var(--text-primary))', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                      {formatBeds(lead)}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '14px', color: 'hsl(var(--text-primary))', borderBottom: '1px solid hsl(var(--border-subtle))', maxWidth: '200px' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                        {formatAreas(lead)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setShowModal(false)}
        >
          <div
            style={{
              backgroundColor: 'hsl(var(--surface-raised))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 'var(--radius-xl)',
              boxShadow: 'var(--elevation-4)',
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90vh',
              overflow: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              borderBottom: '1px solid hsl(var(--border))',
            }}>
              <span style={{ fontSize: '18px', fontWeight: 600, color: 'hsl(var(--text-primary))' }}>New Lead</span>
              <button
                onClick={() => setShowModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'hsl(var(--text-secondary))',
                  padding: '4px',
                  display: 'flex',
                }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreate}>
              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={labelStyle}>Client</label>
                  <select
                    value={formData.clientId}
                    onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                    style={selectStyle}
                    required
                  >
                    <option value="">Select a client</option>
                    {clients?.map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}{c.company ? ` — ${c.company}` : ''}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Industry</label>
                  <select
                    value={formData.industry}
                    onChange={(e) => {
                      const ind = e.target.value as IndustryKey;
                      const firstType = Object.keys(INDUSTRY_CONFIG[ind].dealTypes)[0];
                      setFormData({ ...formData, industry: ind, dealType: firstType });
                    }}
                    style={selectStyle}
                  >
                    {INDUSTRY_ORDER.map(ind => (
                      <option key={ind} value={ind}>{INDUSTRY_CONFIG[ind].label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Deal Type</label>
                  <select
                    value={formData.dealType}
                    onChange={(e) => setFormData({ ...formData, dealType: e.target.value })}
                    style={selectStyle}
                  >
                    {Object.entries(INDUSTRY_CONFIG[formData.industry]?.dealTypes ?? {}).map(([val, label]) => (
                      <option key={val} value={val}>{label as string}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Stage</label>
                  <select
                    value={formData.stage}
                    onChange={(e) => setFormData({ ...formData, stage: e.target.value })}
                    style={selectStyle}
                  >
                    {Object.entries(STAGES).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Temperature</label>
                  <select
                    value={formData.temperature}
                    onChange={(e) => setFormData({ ...formData, temperature: e.target.value })}
                    style={selectStyle}
                  >
                    <option value="hot">Hot</option>
                    <option value="warm">Warm</option>
                    <option value="cold">Cold</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Lead Source</label>
                  <select
                    value={formData.source}
                    onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                    style={selectStyle}
                  >
                    <option value="">Select source</option>
                    <option value="Property Finder">Property Finder</option>
                    <option value="Bayut">Bayut</option>
                    <option value="Dubizzle">Dubizzle</option>
                    <option value="Dubizzle Pro">Dubizzle Pro</option>
                    <option value="Instagram">Instagram</option>
                    <option value="Facebook">Facebook</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Google Ads">Google Ads</option>
                    <option value="Referral">Referral</option>
                    <option value="Walk-in">Walk-in</option>
                    <option value="Cold Call">Cold Call</option>
                    <option value="Website">Website</option>
                    <option value="Exhibition">Exhibition / Event</option>
                    <option value="Developer">Developer</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Assigned Agent</label>
                  <select
                    value={formData.assignedUserId}
                    onChange={(e) => setFormData({ ...formData, assignedUserId: e.target.value })}
                    style={selectStyle}
                  >
                    <option value="">Unassigned</option>
                    {users?.map((u: any) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '12px',
                padding: '16px 20px',
                borderTop: '1px solid hsl(var(--border))',
              }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: 'hsl(var(--surface-raised))',
                    color: 'hsl(var(--text-primary))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: 'var(--radius)',
                    fontSize: '14px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: 'hsl(var(--primary))',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 'var(--radius)',
                    fontSize: '14px',
                    fontWeight: 500,
                    cursor: isSubmitting ? 'not-allowed' : 'pointer',
                    opacity: isSubmitting ? 0.7 : 1,
                  }}
                >
                  {isSubmitting ? 'Creating...' : 'Create Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>

      {showCc && <CcModal token={token!} onClose={() => setShowCc(false)} />}

      {selectedLead && (
        <LeadDetailPanel
          lead={selectedLead}
          users={users || []}
          onClose={() => setSelectedLeadId(null)}
          onSaved={() => { refetch(); }}
          token={token!}
        />
      )}
    </div>
  );
};

// Says whether the "assigned to you" email actually left.
function reportAssignmentEmail(email?: { sent: boolean; cc: string[]; reason?: string }) {
  if (!email) return;
  if (email.sent) toast.success(email.cc.length ? `Email sent, copying ${email.cc.length}` : 'Email sent to the new owner');
  else toast.error(`Assigned, but no email went out. ${email.reason || ''}`, { duration: 8000 });
}

// Who gets a copy of every "lead assigned" email.
function CcModal({ token, onClose }: { token: string; onClose: () => void }) {
  const [cc, setCc] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'readonly' | 'saving'>('loading');
  useEffect(() => {
    apiCall('/api/leads/email-settings', { token })
      .then((r: any) => { setCc(r.cc || ''); setState(r.canEdit ? 'ready' : 'readonly'); })
      .catch((e: any) => { toast.error(e.message || 'Could not load the CC list'); onClose(); });
  }, []);
  const save = async () => {
    setState('saving');
    try {
      await apiCall('/api/leads/email-settings', { method: 'PUT' as any, body: { cc }, token });
      toast.success('CC list saved');
      onClose();
    } catch (e: any) {
      toast.error(e.message || 'Could not save');
      setState('ready');
    }
  };
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: '440px', background: 'hsl(var(--surface))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)', padding: '20px' }}>
        <h3 style={{ margin: '0 0 6px', fontSize: '16px', color: 'hsl(var(--text-primary))' }}>Copy these people on assignment emails</h3>
        <p style={{ margin: '0 0 12px', fontSize: '13px', color: 'hsl(var(--text-secondary))' }}>One email address per line. They are CC'd each time a lead is assigned.</p>
        <textarea value={cc} onChange={(e) => setCc(e.target.value.replace(/,\s*/g, '\n'))} rows={5} disabled={state !== 'ready'} placeholder="manager@company.com"
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', background: 'hsl(var(--surface-raised))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)', color: 'hsl(var(--text-primary))', fontSize: '14px' }} />
        {state === 'readonly' && <p style={{ fontSize: '12px', color: 'hsl(var(--text-secondary))' }}>Only an admin or branch manager can change this.</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' }}>
          <button type="button" onClick={onClose} style={{ padding: '8px 16px', background: 'hsl(var(--surface-raised))', color: 'hsl(var(--text-primary))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)', cursor: 'pointer' }}>Close</button>
          <button type="button" onClick={save} disabled={state !== 'ready'} style={{ padding: '8px 16px', background: 'hsl(var(--primary))', color: '#fff', border: 'none', borderRadius: 'var(--radius)', cursor: 'pointer' }}>Save</button>
        </div>
      </div>
    </div>
  );
}

interface LeadDetailPanelProps {
  lead: any;
  users: any[];
  onClose: () => void;
  onSaved: () => void;
  token: string;
}

function LeadDetailPanel({ lead, users, onClose, onSaved, token }: LeadDetailPanelProps) {
  const { formatCurrency } = useCurrency();
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [areaInput, setAreaInput] = useState('');
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [convertIndustry, setConvertIndustry] = useState<IndustryKey>((lead.industry || 'real_estate') as IndustryKey);
  const [convertDealType, setConvertDealType] = useState(() => {
    const ind = (lead.industry || 'real_estate') as IndustryKey;
    const cfg = INDUSTRY_CONFIG[ind];
    return cfg?.dealTypes[lead.dealType] ? lead.dealType : Object.keys(cfg?.dealTypes ?? {})[0] || 'secondary';
  });
  const [convertStage, setConvertStage] = useState('');
  const [isConverting, setIsConverting] = useState(false);

  const [form, setForm] = useState({
    stage: lead.stage || 'new',
    temperature: lead.temperature || 'cold',
    budgetMin: lead.budgetMin || '',
    budgetMax: lead.budgetMax || '',
    bedsMin: lead.bedsMin != null ? String(lead.bedsMin) : '',
    bedsMax: lead.bedsMax != null ? String(lead.bedsMax) : '',
    areaPreferenceIds: lead.areaPreferenceIds || [],
    propertyType: lead.propertyType || '',
    purpose: lead.purpose || '',
    timeline: lead.timeline || '',
    financeType: lead.financeType || '',
    lostReason: lead.lostReason || '',
    lostNotes: lead.lostNotes || '',
  });

  useEffect(() => {
    setForm({
      stage: lead.stage || 'new',
      temperature: lead.temperature || 'cold',
      budgetMin: lead.budgetMin || '',
      budgetMax: lead.budgetMax || '',
      bedsMin: lead.bedsMin != null ? String(lead.bedsMin) : '',
      bedsMax: lead.bedsMax != null ? String(lead.bedsMax) : '',
      areaPreferenceIds: lead.areaPreferenceIds || [],
      propertyType: lead.propertyType || '',
      purpose: lead.purpose || '',
      timeline: lead.timeline || '',
      financeType: lead.financeType || '',
      lostReason: lead.lostReason || '',
      lostNotes: lead.lostNotes || '',
    });
    setFieldErrors({});
    setAreaInput('');
  }, [lead.id]);

  const showLostFields = form.stage === 'not_interested';

  const validate = (): boolean => {
    const errors: Record<string, string> = {};

    if (form.stage === 'not_interested') {
      if (!form.lostReason) {
        errors.lostReason = 'Lost reason is required';
      }
    }

    if (form.stage === 'qualified') {
      const hasBudget = form.budgetMin || form.budgetMax || lead.budget;
      if (!hasBudget) errors.budgetMin = 'Budget range is required';

      const hasBeds = form.bedsMin || form.bedsMax || lead.bedsRequired != null;
      if (!hasBeds) errors.bedsMin = 'Beds range is required';

      const hasArea = (form.areaPreferenceIds && form.areaPreferenceIds.length > 0) || lead.areaPreference;
      if (!hasArea) errors.areaPreferenceIds = 'At least one area is required';

      if (!form.propertyType) errors.propertyType = 'Property type is required';
      if (!form.financeType) errors.financeType = 'Finance type is required';
      if (!form.timeline) errors.timeline = 'Timeline is required';
      if (!form.purpose) errors.purpose = 'Purpose is required';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const body: any = {
        stage: form.stage,
        temperature: form.temperature,
        budgetMin: form.budgetMin || null,
        budgetMax: form.budgetMax || null,
        bedsMin: form.bedsMin ? parseInt(form.bedsMin) : null,
        bedsMax: form.bedsMax ? parseInt(form.bedsMax) : null,
        areaPreferenceIds: form.areaPreferenceIds,
        propertyType: form.propertyType || null,
        purpose: form.purpose || null,
        timeline: form.timeline || null,
        financeType: form.financeType || null,
      };
      if (showLostFields) {
        body.lostReason = form.lostReason;
        body.lostNotes = form.lostNotes || null;
      } else {
        body.lostReason = null;
        body.lostNotes = null;
      }
      await apiCall(`/api/leads/${lead.id}`, { method: 'PATCH' as any, body, token });
      toast.success('Lead updated');
      onSaved();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update lead');
    } finally {
      setSaving(false);
    }
  };

  // Dynamic stages from INDUSTRY_CONFIG — no local hard-coded list needed
  const getConvertStages = (ind: IndustryKey, dt: string) =>
    (INDUSTRY_CONFIG[ind]?.stages?.[dt] ?? []).map(v => ({
      value: v,
      label: INDUSTRY_CONFIG[ind]?.stageLabels?.[v] ?? v,
    }));

  const defaultStage = (ind: IndustryKey, dt: string) => getConvertStages(ind, dt)[0]?.value || '';

  const handleConvertToDeal = async () => {
    const stage = convertStage || defaultStage(convertIndustry, convertDealType);
    const dealTypeLabel = INDUSTRY_CONFIG[convertIndustry]?.dealTypes?.[convertDealType] ?? convertDealType;
    setIsConverting(true);
    try {
      await apiCall('/api/deals', {
        method: 'POST',
        body: {
          title: `${lead.clientName} — ${dealTypeLabel}`,
          clientId: lead.clientId,
          leadId: lead.id,
          industry: convertIndustry,
          dealType: convertDealType,
          stage,
        },
        token,
      });
      toast.success('Deal created successfully');
      setShowConvertModal(false);
      onSaved();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create deal');
    } finally {
      setIsConverting(false);
    }
  };

  const addArea = () => {
    const trimmed = areaInput.trim();
    if (trimmed && !form.areaPreferenceIds.includes(trimmed)) {
      setForm({ ...form, areaPreferenceIds: [...form.areaPreferenceIds, trimmed] });
    }
    setAreaInput('');
  };

  const removeArea = (area: string) => {
    setForm({ ...form, areaPreferenceIds: form.areaPreferenceIds.filter((a: string) => a !== area) });
  };

  const panelInput: React.CSSProperties = {
    width: '100%',
    padding: '8px 12px',
    backgroundColor: 'hsl(var(--surface-raised))',
    border: '1px solid hsl(var(--border))',
    borderRadius: 'var(--radius)',
    fontSize: '13px',
    color: 'hsl(var(--text-primary))',
    outline: 'none',
  };

  const panelSelect: React.CSSProperties = {
    ...panelInput,
    appearance: 'none' as const,
    cursor: 'pointer',
  };

  const panelLabel: React.CSSProperties = {
    display: 'block',
    fontSize: '12px',
    fontWeight: 600,
    color: 'hsl(var(--text-secondary))',
    marginBottom: '4px',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  };

  const sectionTitle: React.CSSProperties = {
    fontSize: '13px',
    fontWeight: 600,
    color: 'hsl(var(--text-primary))',
    marginBottom: '12px',
    paddingBottom: '6px',
    borderBottom: '1px solid hsl(var(--border-subtle))',
  };

  const legacyHint: React.CSSProperties = {
    fontSize: '11px',
    color: 'hsl(var(--text-muted))',
    fontStyle: 'italic',
    marginTop: '2px',
  };

  const errorText: React.CSSProperties = {
    fontSize: '11px',
    color: '#ef4444',
    marginTop: '2px',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  };

  const errorBorder = '1px solid #ef4444';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'flex',
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.4)',
        backdropFilter: 'blur(2px)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '480px',
          height: '100%',
          backgroundColor: 'hsl(var(--surface-raised))',
          borderLeft: '1px solid hsl(var(--border))',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '16px 20px',
          borderBottom: '1px solid hsl(var(--border))',
          position: 'sticky',
          top: 0,
          backgroundColor: 'hsl(var(--surface-raised))',
          zIndex: 10,
        }}>
          <span style={{ fontSize: '16px', fontWeight: 600, color: 'hsl(var(--text-primary))' }}>
            Lead Details
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={() => {
                setConvertDealType(lead.dealType || 'secondary');
                setConvertStage('');
                setShowConvertModal(true);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                backgroundColor: 'hsl(var(--primary))',
                color: '#fff',
                border: 'none',
                borderRadius: 'var(--radius)',
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer',
              }}
              title="Convert to Deal"
            >
              <ArrowRight size={14} />
              Convert to Deal
            </button>
            <button
              onClick={onClose}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'hsl(var(--text-secondary))', padding: '4px', display: 'flex' }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <span style={panelLabel}>Client</span>
              <p style={{ fontSize: '14px', color: 'hsl(var(--text-primary))', margin: 0 }}>{lead.clientName || '—'}</p>
            </div>
            <div>
              <span style={panelLabel}>Phone</span>
              <p style={{ fontSize: '14px', color: 'hsl(var(--text-primary))', margin: 0 }}>{lead.clientPhone || '—'}</p>
            </div>
            <div>
              <span style={panelLabel}>Deal Type</span>
              <p style={{ fontSize: '14px', color: 'hsl(var(--text-primary))', margin: 0 }}>{ALL_DEAL_TYPE_LABELS[lead.dealType] || lead.dealType}</p>
            </div>
            <div>
              <span style={panelLabel}>Assigned Agent</span>
              <select
                value={lead.assignedUserId || ''}
                onChange={async (e) => {
                  if (!e.target.value) return;
                  try {
                    const res: any = await apiCall(`/api/leads/${lead.id}`, { method: 'PATCH' as any, body: { assignedUserId: e.target.value }, token });
                    toast.success('Lead assigned');
                    reportAssignmentEmail(res?.assignmentEmail);
                    onSaved();
                  } catch (err: any) {
                    toast.error(err.message || 'Failed to assign the lead');
                  }
                }}
                style={{ width: '100%', padding: '6px 8px', background: 'hsl(var(--surface-raised))', color: 'hsl(var(--text-primary))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)', fontSize: '13px' }}
              >
                <option value="" disabled>Unassigned</option>
                {users.map((u: any) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <div style={sectionTitle}>Stage & Temperature</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={panelLabel}>Stage</label>
                <select
                  value={form.stage}
                  onChange={(e) => setForm({ ...form, stage: e.target.value })}
                  style={panelSelect}
                >
                  {Object.entries({ ...STAGES, ...LEGACY_STAGES }).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={panelLabel}>Temperature</label>
                <select
                  value={form.temperature}
                  onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                  style={panelSelect}
                >
                  <option value="hot">🔴 Hot</option>
                  <option value="warm">🟠 Warm</option>
                  <option value="cold">🔵 Cold</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <div style={sectionTitle}>Qualification</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={panelLabel}>Budget Min</label>
                  <input
                    type="number"
                    value={form.budgetMin}
                    onChange={(e) => setForm({ ...form, budgetMin: e.target.value })}
                    placeholder="Min"
                    style={{ ...panelInput, border: fieldErrors.budgetMin ? errorBorder : panelInput.border }}
                  />
                  {!form.budgetMin && !form.budgetMax && lead.budget && (
                    <div style={legacyHint}>Legacy: {formatCurrency(parseFloat(lead.budget), lead.clientCurrency || 'USD')}</div>
                  )}
                  {fieldErrors.budgetMin && <div style={errorText}><AlertCircle size={10} />{fieldErrors.budgetMin}</div>}
                </div>
                <div>
                  <label style={panelLabel}>Budget Max</label>
                  <input
                    type="number"
                    value={form.budgetMax}
                    onChange={(e) => setForm({ ...form, budgetMax: e.target.value })}
                    placeholder="Max"
                    style={panelInput}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={panelLabel}>Beds Min</label>
                  <input
                    type="number"
                    value={form.bedsMin}
                    onChange={(e) => setForm({ ...form, bedsMin: e.target.value })}
                    placeholder="Min"
                    style={{ ...panelInput, border: fieldErrors.bedsMin ? errorBorder : panelInput.border }}
                  />
                  {!form.bedsMin && !form.bedsMax && lead.bedsRequired != null && (
                    <div style={legacyHint}>Legacy: {lead.bedsRequired} beds</div>
                  )}
                  {fieldErrors.bedsMin && <div style={errorText}><AlertCircle size={10} />{fieldErrors.bedsMin}</div>}
                </div>
                <div>
                  <label style={panelLabel}>Beds Max</label>
                  <input
                    type="number"
                    value={form.bedsMax}
                    onChange={(e) => setForm({ ...form, bedsMax: e.target.value })}
                    placeholder="Max"
                    style={panelInput}
                  />
                </div>
              </div>

              <div>
                <label style={panelLabel}>Area Preferences</label>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '6px' }}>
                  <input
                    type="text"
                    value={areaInput}
                    onChange={(e) => setAreaInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addArea(); } }}
                    placeholder="Type area and press Enter"
                    style={{ ...panelInput, flex: 1, border: fieldErrors.areaPreferenceIds ? errorBorder : panelInput.border }}
                  />
                  <button
                    type="button"
                    onClick={addArea}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: 'hsl(var(--primary))',
                      color: '#fff',
                      border: 'none',
                      borderRadius: 'var(--radius)',
                      fontSize: '12px',
                      fontWeight: 500,
                      cursor: 'pointer',
                    }}
                  >
                    Add
                  </button>
                </div>
                {form.areaPreferenceIds.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {form.areaPreferenceIds.map((area: string) => (
                      <span
                        key={area}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          backgroundColor: 'hsl(var(--primary) / 0.15)',
                          color: 'hsl(var(--primary))',
                          fontSize: '12px',
                          fontWeight: 500,
                        }}
                      >
                        {area}
                        <button
                          type="button"
                          onClick={() => removeArea(area)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: 0,
                            color: 'hsl(var(--primary))',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                {form.areaPreferenceIds.length === 0 && lead.areaPreference && (
                  <div style={legacyHint}>Legacy: {lead.areaPreference}</div>
                )}
                {fieldErrors.areaPreferenceIds && <div style={errorText}><AlertCircle size={10} />{fieldErrors.areaPreferenceIds}</div>}
              </div>

              <div>
                <label style={panelLabel}>Property Type</label>
                <select
                  value={form.propertyType}
                  onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                  style={{ ...panelSelect, border: fieldErrors.propertyType ? errorBorder : panelSelect.border }}
                >
                  <option value="">Select property type</option>
                  {Object.entries(PROPERTY_TYPE_OPTIONS).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
                {fieldErrors.propertyType && <div style={errorText}><AlertCircle size={10} />{fieldErrors.propertyType}</div>}
              </div>

              <div>
                <label style={panelLabel}>Purpose</label>
                <select
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  style={{ ...panelSelect, border: fieldErrors.purpose ? errorBorder : panelSelect.border }}
                >
                  <option value="">Select purpose</option>
                  {Object.entries(PURPOSE_OPTIONS).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
                {fieldErrors.purpose && <div style={errorText}><AlertCircle size={10} />{fieldErrors.purpose}</div>}
              </div>

              <div>
                <label style={panelLabel}>Timeline</label>
                <select
                  value={form.timeline}
                  onChange={(e) => setForm({ ...form, timeline: e.target.value })}
                  style={{ ...panelSelect, border: fieldErrors.timeline ? errorBorder : panelSelect.border }}
                >
                  <option value="">Select timeline</option>
                  {Object.entries(TIMELINE_OPTIONS).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
                {fieldErrors.timeline && <div style={errorText}><AlertCircle size={10} />{fieldErrors.timeline}</div>}
              </div>

              <div>
                <label style={panelLabel}>Finance Type</label>
                <select
                  value={form.financeType}
                  onChange={(e) => setForm({ ...form, financeType: e.target.value })}
                  style={{ ...panelSelect, border: fieldErrors.financeType ? errorBorder : panelSelect.border }}
                >
                  <option value="">Select finance type</option>
                  {Object.entries(FINANCE_TYPE_OPTIONS).map(([val, label]) => (
                    <option key={val} value={val}>{label}</option>
                  ))}
                </select>
                {fieldErrors.financeType && <div style={errorText}><AlertCircle size={10} />{fieldErrors.financeType}</div>}
              </div>
            </div>
          </div>

          {showLostFields && (
            <div>
              <div style={{ ...sectionTitle, color: '#ef4444' }}>Lost Reason</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={panelLabel}>Reason</label>
                  <select
                    value={form.lostReason}
                    onChange={(e) => setForm({ ...form, lostReason: e.target.value })}
                    style={{ ...panelSelect, border: fieldErrors.lostReason ? errorBorder : panelSelect.border }}
                  >
                    <option value="">Select reason</option>
                    {Object.entries(LOST_REASON_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                  {fieldErrors.lostReason && <div style={errorText}><AlertCircle size={10} />{fieldErrors.lostReason}</div>}
                </div>
                <div>
                  <label style={panelLabel}>Notes</label>
                  <textarea
                    value={form.lostNotes}
                    onChange={(e) => setForm({ ...form, lostNotes: e.target.value })}
                    placeholder="Additional notes about why this lead was lost..."
                    rows={3}
                    style={{ ...panelInput, resize: 'vertical' as const }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div style={{
          padding: '16px 20px',
          borderTop: '1px solid hsl(var(--border))',
          position: 'sticky',
          bottom: 0,
          backgroundColor: 'hsl(var(--surface-raised))',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
        }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 16px',
              backgroundColor: 'hsl(var(--surface-raised))',
              color: 'hsl(var(--text-primary))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 'var(--radius)',
              fontSize: '14px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              backgroundColor: 'hsl(var(--primary))',
              color: '#fff',
              border: 'none',
              borderRadius: 'var(--radius)',
              fontSize: '14px',
              fontWeight: 500,
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.7 : 1,
            }}
          >
            <Save size={14} />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Convert to Deal Modal */}
      {showConvertModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setShowConvertModal(false)}
        >
          <div
            style={{
              backgroundColor: 'hsl(var(--surface-raised))',
              border: '1px solid hsl(var(--border))',
              borderRadius: '12px',
              boxShadow: '0 24px 48px rgba(0,0,0,0.4)',
              width: '100%',
              maxWidth: '400px',
              margin: '0 16px',
              padding: '24px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <span style={{ fontSize: '16px', fontWeight: 600, color: 'hsl(var(--text-primary))' }}>Convert to Deal</span>
              <button onClick={() => setShowConvertModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'hsl(var(--text-secondary))', padding: '4px', display: 'flex' }}>
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '13px', color: 'hsl(var(--text-secondary))', marginBottom: '20px', lineHeight: 1.5 }}>
              Create a deal for <strong style={{ color: 'hsl(var(--text-primary))' }}>{lead.clientName}</strong>.
            </p>

            {/* Industry */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'hsl(var(--text-secondary))', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Industry
              </label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {INDUSTRY_ORDER.map(ind => (
                  <button key={ind}
                    onClick={() => {
                      setConvertIndustry(ind);
                      const firstType = Object.keys(INDUSTRY_CONFIG[ind].dealTypes)[0];
                      setConvertDealType(firstType);
                      setConvertStage('');
                    }}
                    style={{
                      padding: '6px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 500, cursor: 'pointer',
                      border: convertIndustry === ind ? `1px solid ${INDUSTRY_CONFIG[ind].color}` : '1px solid hsl(var(--border))',
                      backgroundColor: convertIndustry === ind ? `${INDUSTRY_CONFIG[ind].color}22` : 'hsl(var(--surface-active))',
                      color: convertIndustry === ind ? INDUSTRY_CONFIG[ind].color : 'hsl(var(--text-secondary))',
                    }}
                  >
                    {INDUSTRY_CONFIG[ind].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Deal Type */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'hsl(var(--text-secondary))', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Deal Type
              </label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {Object.entries(INDUSTRY_CONFIG[convertIndustry]?.dealTypes ?? {}).map(([val, lbl]) => (
                  <button key={val}
                    onClick={() => { setConvertDealType(val); setConvertStage(''); }}
                    style={{
                      padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 500, cursor: 'pointer',
                      border: convertDealType === val ? '1px solid hsl(var(--primary))' : '1px solid hsl(var(--border))',
                      backgroundColor: convertDealType === val ? 'hsl(var(--primary) / 0.15)' : 'hsl(var(--surface-active))',
                      color: convertDealType === val ? 'hsl(var(--primary))' : 'hsl(var(--text-secondary))',
                    }}
                  >
                    {lbl as string}
                  </button>
                ))}
              </div>
            </div>

            {/* Starting Stage */}
            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'hsl(var(--text-secondary))', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Starting Stage
              </label>
              <select
                value={convertStage || defaultStage(convertIndustry, convertDealType)}
                onChange={(e) => setConvertStage(e.target.value)}
                style={{
                  width: '100%', padding: '10px 12px',
                  backgroundColor: 'hsl(var(--surface-active))',
                  border: '1px solid hsl(var(--border))', borderRadius: '8px',
                  fontSize: '13px', color: 'hsl(var(--text-primary))',
                  outline: 'none', appearance: 'none', cursor: 'pointer',
                }}
              >
                {getConvertStages(convertIndustry, convertDealType).map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setShowConvertModal(false)}
                style={{
                  flex: 1,
                  padding: '10px',
                  backgroundColor: 'transparent',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: 'hsl(var(--text-primary))',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleConvertToDeal}
                disabled={isConverting}
                style={{
                  flex: 1,
                  padding: '10px',
                  backgroundColor: 'hsl(var(--primary))',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: '#fff',
                  cursor: isConverting ? 'not-allowed' : 'pointer',
                  opacity: isConverting ? 0.7 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                {isConverting ? 'Creating...' : (
                  <>
                    <ArrowRight size={14} />
                    Create Deal
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Leads;
