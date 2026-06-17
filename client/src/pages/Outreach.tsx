import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { apiRequest } from '@/lib/queryClient';
import { Send, MailOpen, TrendingUp, AlertCircle, CheckCircle2, Clock, XCircle, Loader2 } from 'lucide-react';

interface Campaign {
  id: string;
  campaignName: string;
  subject: string;
  campaignType: string;
  sent: number;
  totalCount: number;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  opened: number;
  bounced: number;
  openRate: number;
  bounceRate: number;
  createdAt: string;
  updatedAt: string;
}

interface OutreachStats {
  totalSent: number;
  totalOpens: number;
  emailsOpened: number;
  bouncedCount: number;
  openRate: number;
  bounceRate: number;
  dailyVolume: { date: string; count: number }[];
  campaigns: Campaign[];
  trackedSent: number;
}

const PERIOD_OPTIONS = [
  { value: '7d',  label: 'Last 7 days'  },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time'     },
];

function StatusBadge({ status, sent, total }: { status: Campaign['status']; sent: number; total: number }) {
  const pct = total > 0 ? Math.round((sent / total) * 100) : 0;
  const cfg = {
    completed:  { icon: <CheckCircle2 className="w-3 h-3" />, label: 'Completed',  color: '#34d399', bg: 'rgba(52,211,153,0.12)'  },
    in_progress:{ icon: <Loader2    className="w-3 h-3 animate-spin" />, label: `${pct}% sent`, color: '#8ab4f8', bg: 'rgba(138,180,248,0.12)' },
    pending:    { icon: <Clock      className="w-3 h-3" />, label: 'Queued',    color: '#fbbf24', bg: 'rgba(251,191,36,0.12)'  },
    cancelled:  { icon: <XCircle   className="w-3 h-3" />, label: 'Cancelled', color: '#f87171', bg: 'rgba(248,113,113,0.12)' },
  }[status] ?? { icon: null, label: status, color: 'var(--theme-text-muted)', bg: 'rgba(255,255,255,0.05)' };

  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 9px', borderRadius: 20,
      background: cfg.bg, color: cfg.color,
      fontSize: 11, fontWeight: 600,
    }}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

function ProgressBar({ value, total, color }: { value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 99, background: color, transition: 'width 0.4s ease' }} />
      </div>
      <span style={{ fontSize: 11, color: 'var(--theme-text-dim)', minWidth: 28, textAlign: 'right' }}>{pct}%</span>
    </div>
  );
}

export default function Outreach() {
  const [period, setPeriod] = useState('all');

  const { data: stats, isLoading } = useQuery<OutreachStats>({
    queryKey: ['/api/outreach/stats', period],
    queryFn: () => apiRequest(`/api/outreach/stats?period=${period}`),
    refetchOnWindowFocus: false,
    refetchInterval: 30000,
  });

  const statCards = [
    {
      label: 'Total Sent',
      value: (stats?.totalSent ?? 0).toLocaleString(),
      sub: `${(stats?.trackedSent ?? 0).toLocaleString()} with open tracking`,
      icon: <Send className="w-5 h-5" />,
      color: '#8ab4f8',
      bg: 'rgba(138,180,248,0.08)',
    },
    {
      label: 'Emails Opened',
      value: (stats?.emailsOpened ?? 0).toLocaleString(),
      sub: `${(stats?.totalOpens ?? 0).toLocaleString()} total opens`,
      icon: <MailOpen className="w-5 h-5" />,
      color: '#34d399',
      bg: 'rgba(52,211,153,0.08)',
    },
    {
      label: 'Open Rate',
      value: `${stats?.openRate ?? 0}%`,
      sub: 'Of tracked emails opened',
      icon: <TrendingUp className="w-5 h-5" />,
      color: '#a78bfa',
      bg: 'rgba(167,139,250,0.08)',
    },
    {
      label: 'Bounced',
      value: (stats?.bouncedCount ?? 0).toLocaleString(),
      sub: `${stats?.bounceRate ?? 0}% bounce rate`,
      icon: <AlertCircle className="w-5 h-5" />,
      color: (stats?.bouncedCount ?? 0) > 0 ? '#f87171' : 'var(--theme-text-muted)',
      bg: (stats?.bouncedCount ?? 0) > 0 ? 'rgba(248,113,113,0.08)' : 'rgba(255,255,255,0.03)',
    },
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{
        background: 'var(--theme-bg-tertiary)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 8, padding: '8px 14px',
        fontSize: 12, color: 'var(--theme-text-primary)',
      }}>
        <p style={{ marginBottom: 2, color: 'var(--theme-text-muted)' }}>{label}</p>
        <p style={{ fontWeight: 600, color: '#8ab4f8' }}>{payload[0].value.toLocaleString()} sent</p>
      </div>
    );
  };

  const card: React.CSSProperties = {
    background: 'var(--theme-bg-secondary)',
    borderRadius: 14,
    border: '1px solid rgba(255,255,255,0.07)',
    padding: '22px 24px',
  };

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1160, margin: '0 auto' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--theme-text-primary)', marginBottom: 4 }}>
            Email Outreach
          </h1>
          <p style={{ fontSize: 13, color: 'var(--theme-text-muted)' }}>
            All campaigns sent from the CRM — sent counts, delivery progress, opens and bounces.
          </p>
        </div>
        <select
          value={period}
          onChange={e => setPeriod(e.target.value)}
          style={{
            padding: '8px 14px', borderRadius: 8, fontSize: 13,
            background: 'var(--theme-bg-secondary)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: 'var(--theme-text-primary)',
            cursor: 'pointer', outline: 'none', flexShrink: 0,
          }}
        >
          {PERIOD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        {statCards.map(sc => (
          <div key={sc.label} style={{ ...card, background: sc.bg }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--theme-text-dim)' }}>
                {sc.label}
              </p>
              <span style={{ color: sc.color, opacity: 0.7 }}>{sc.icon}</span>
            </div>
            <p style={{ fontSize: 30, fontWeight: 800, color: sc.color, lineHeight: 1, marginBottom: 6 }}>
              {isLoading ? '—' : sc.value}
            </p>
            <p style={{ fontSize: 11, color: 'var(--theme-text-dim)' }}>{sc.sub}</p>
          </div>
        ))}
      </div>

      {/* Send Volume Chart */}
      <div style={{ ...card, marginBottom: 24 }}>
        <h2 style={{ fontSize: 13, fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: 18, letterSpacing: '0.02em' }}>
          Send Volume · Last 30 Days
        </h2>
        {isLoading ? (
          <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--theme-text-dim)', fontSize: 13 }}>Loading…</div>
        ) : stats?.dailyVolume?.length ? (
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={stats.dailyVolume} margin={{ top: 0, right: 8, left: -28, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--theme-text-dim)' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--theme-text-dim)' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(138,180,248,0.06)' }} />
              <Bar dataKey="count" fill="#8ab4f8" radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <p style={{ fontSize: 13, color: 'var(--theme-text-dim)' }}>No sends in the last 30 days</p>
          </div>
        )}
      </div>

      {/* Campaigns Table */}
      <div style={card}>
        <h2 style={{ fontSize: 13, fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: 20, letterSpacing: '0.02em' }}>
          Campaigns
        </h2>

        {isLoading ? (
          <p style={{ fontSize: 13, color: 'var(--theme-text-dim)', padding: '20px 0' }}>Loading…</p>
        ) : !stats?.campaigns?.length ? (
          <div style={{ padding: '40px 0', textAlign: 'center' }}>
            <p style={{ fontSize: 14, color: 'var(--theme-text-muted)', marginBottom: 8 }}>No campaigns yet</p>
            <p style={{ fontSize: 12, color: 'var(--theme-text-dim)' }}>Send a bulk email from the CRM to see it here.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  {['Campaign / Subject', 'Status', 'Sent', 'Delivery', 'Opened', 'Open Rate', 'Bounced', 'Date'].map(h => (
                    <th key={h} style={{
                      textAlign: 'left', padding: '0 14px 12px',
                      fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                      letterSpacing: '0.07em', color: 'var(--theme-text-dim)',
                      whiteSpace: 'nowrap',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {/* Individual / direct emails row — tracked emails not part of a bulk campaign */}
                {(stats.trackedSent ?? 0) > 0 && (
                  <tr
                    style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: 'rgba(167,139,250,0.03)' }}
                  >
                    <td style={{ padding: '14px 14px' }}>
                      <p style={{ fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: 2 }}>Individual Emails</p>
                      <p style={{ fontSize: 11, color: 'var(--theme-text-dim)' }}>CRM direct sends with open tracking</p>
                    </td>
                    <td style={{ padding: '14px 14px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', borderRadius: 20, background: 'rgba(167,139,250,0.12)', color: '#a78bfa', fontSize: 11, fontWeight: 600 }}>
                        Tracked
                      </span>
                    </td>
                    <td style={{ padding: '14px 14px', whiteSpace: 'nowrap' }}>
                      <span style={{ fontWeight: 700, color: 'var(--theme-text-primary)', fontSize: 14 }}>{(stats.trackedSent ?? 0).toLocaleString()}</span>
                    </td>
                    <td style={{ padding: '14px 14px', minWidth: 120 }}>
                      <ProgressBar value={stats.trackedSent ?? 0} total={stats.trackedSent ?? 0} color="#a78bfa" />
                    </td>
                    <td style={{ padding: '14px 14px', color: '#34d399', fontWeight: 600 }}>
                      {(stats.emailsOpened ?? 0).toLocaleString()}
                    </td>
                    <td style={{ padding: '14px 14px' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                        padding: '2px 9px', borderRadius: 20,
                        background: (stats.openRate ?? 0) >= 20 ? 'rgba(52,211,153,0.12)' : 'rgba(255,255,255,0.05)',
                        color: (stats.openRate ?? 0) >= 20 ? '#34d399' : 'var(--theme-text-muted)',
                        fontSize: 11, fontWeight: 600,
                      }}>
                        {stats.openRate ?? 0}%
                      </span>
                    </td>
                    <td style={{ padding: '14px 14px' }}>
                      {(stats.bouncedCount ?? 0) > 0 ? (
                        <span style={{ color: '#f87171', fontWeight: 600 }}>{stats.bouncedCount}</span>
                      ) : (
                        <span style={{ color: 'var(--theme-text-dim)' }}>0</span>
                      )}
                    </td>
                    <td style={{ padding: '14px 14px', color: 'var(--theme-text-dim)', fontSize: 12 }}>—</td>
                  </tr>
                )}
                {stats.campaigns.map((c) => (
                  <tr
                    key={c.id}
                    style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    {/* Campaign name / subject */}
                    <td style={{ padding: '14px 14px' }}>
                      <p style={{ fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: 2, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.campaignName !== c.subject ? c.campaignName : '—'}
                      </p>
                      <p style={{ fontSize: 11, color: 'var(--theme-text-dim)', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.subject}
                      </p>
                    </td>

                    {/* Status */}
                    <td style={{ padding: '14px 14px', whiteSpace: 'nowrap' }}>
                      <StatusBadge status={c.status} sent={c.sent} total={c.totalCount} />
                    </td>

                    {/* Sent count */}
                    <td style={{ padding: '14px 14px', whiteSpace: 'nowrap' }}>
                      <span style={{ fontWeight: 700, color: 'var(--theme-text-primary)', fontSize: 14 }}>
                        {c.sent.toLocaleString()}
                      </span>
                      <span style={{ color: 'var(--theme-text-dim)', fontSize: 11 }}>
                        {' '}/ {c.totalCount.toLocaleString()}
                      </span>
                    </td>

                    {/* Delivery progress bar */}
                    <td style={{ padding: '14px 14px', minWidth: 120 }}>
                      <ProgressBar value={c.sent} total={c.totalCount} color="#8ab4f8" />
                    </td>

                    {/* Opened */}
                    <td style={{ padding: '14px 14px', color: c.opened > 0 ? '#34d399' : 'var(--theme-text-dim)', fontWeight: c.opened > 0 ? 600 : 400 }}>
                      {c.opened > 0 ? c.opened.toLocaleString() : '—'}
                    </td>

                    {/* Open rate */}
                    <td style={{ padding: '14px 14px' }}>
                      {c.opened > 0 ? (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '2px 9px', borderRadius: 20,
                          background: c.openRate >= 20 ? 'rgba(52,211,153,0.12)' : 'rgba(255,255,255,0.05)',
                          color: c.openRate >= 20 ? '#34d399' : 'var(--theme-text-muted)',
                          fontSize: 11, fontWeight: 600,
                        }}>
                          {c.openRate}%
                        </span>
                      ) : (
                        <span style={{ color: 'var(--theme-text-dim)', fontSize: 12 }}>—</span>
                      )}
                    </td>

                    {/* Bounced */}
                    <td style={{ padding: '14px 14px' }}>
                      {c.bounced > 0 ? (
                        <div>
                          <span style={{ color: '#f87171', fontWeight: 600 }}>{c.bounced.toLocaleString()}</span>
                          <span style={{ fontSize: 10, color: 'var(--theme-text-dim)', marginLeft: 4 }}>({c.bounceRate}%)</span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--theme-text-dim)' }}>0</span>
                      )}
                    </td>

                    {/* Date */}
                    <td style={{ padding: '14px 14px', color: 'var(--theme-text-dim)', fontSize: 12, whiteSpace: 'nowrap' }}>
                      {new Date(c.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
