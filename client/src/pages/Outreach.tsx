import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { useApi } from '../hooks/useApi';

interface OutreachStats {
  totalSent: number;
  totalOpens: number;
  emailsOpened: number;
  bouncedCount: number;
  openRate: number;
  bounceRate: number;
  dailyVolume: { date: string; count: number }[];
  campaigns: {
    campaignName: string;
    sent: number;
    opened: number;
    bounced: number;
    openRate: number;
    lastSent: string | null;
  }[];
}

const PERIOD_OPTIONS = [
  { value: '7d',  label: 'Last 7 days'  },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time'     },
];

const card = {
  background: 'var(--theme-bg-secondary)',
  borderRadius: '14px',
  border: '1px solid rgba(255,255,255,0.07)',
  padding: '22px 24px',
} as React.CSSProperties;

export default function Outreach() {
  const [period, setPeriod] = useState('30d');
  const { request } = useApi();

  const { data: stats, isLoading } = useQuery<OutreachStats>({
    queryKey: ['/api/outreach/stats', period],
    queryFn: () => request(`/api/outreach/stats?period=${period}`),
    refetchOnWindowFocus: false,
  });

  const statCards = [
    {
      label: 'Total Sent',
      value: stats?.totalSent ?? 0,
      sub: `${period === 'all' ? 'All time' : 'This period'}`,
      color: '#8ab4f8',
      bg: 'rgba(138,180,248,0.08)',
    },
    {
      label: 'Emails Opened',
      value: stats?.emailsOpened ?? 0,
      sub: `${stats?.totalOpens ?? 0} total opens`,
      color: '#34d399',
      bg: 'rgba(52,211,153,0.08)',
    },
    {
      label: 'Open Rate',
      value: `${stats?.openRate ?? 0}%`,
      sub: 'Unique opens',
      color: '#a78bfa',
      bg: 'rgba(167,139,250,0.08)',
    },
    {
      label: 'Bounced',
      value: stats?.bouncedCount ?? 0,
      sub: `${stats?.bounceRate ?? 0}% bounce rate`,
      color: stats?.bouncedCount ? '#f87171' : 'var(--theme-text-muted)',
      bg: stats?.bouncedCount ? 'rgba(248,113,113,0.08)' : 'rgba(255,255,255,0.03)',
    },
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{
        background: 'var(--theme-bg-tertiary)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 8,
        padding: '8px 14px',
        fontSize: 12,
        color: 'var(--theme-text-primary)',
      }}>
        <p style={{ marginBottom: 2, color: 'var(--theme-text-muted)' }}>{label}</p>
        <p style={{ fontWeight: 600, color: '#8ab4f8' }}>{payload[0].value} sent</p>
      </div>
    );
  };

  return (
    <div style={{ padding: '28px 32px', maxWidth: '1120px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--theme-text-primary)', marginBottom: '4px' }}>
            Email Outreach
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--theme-text-muted)' }}>
            Track campaign performance and email engagement. Tag emails as "Outreach" when sending from CRM to track them here.
          </p>
        </div>
        <select
          value={period}
          onChange={e => setPeriod(e.target.value)}
          style={{
            padding: '8px 14px',
            borderRadius: '8px',
            fontSize: '13px',
            background: 'var(--theme-bg-secondary)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: 'var(--theme-text-primary)',
            cursor: 'pointer',
            outline: 'none',
            flexShrink: 0,
          }}
        >
          {PERIOD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        {statCards.map(sc => (
          <div key={sc.label} style={{ ...card, background: sc.bg }}>
            <p style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--theme-text-dim)', marginBottom: '10px' }}>
              {sc.label}
            </p>
            <p style={{ fontSize: '30px', fontWeight: 800, color: sc.color, lineHeight: 1, marginBottom: '6px' }}>
              {isLoading ? '—' : sc.value}
            </p>
            <p style={{ fontSize: '11px', color: 'var(--theme-text-dim)' }}>{sc.sub}</p>
          </div>
        ))}
      </div>

      {/* Volume Chart */}
      <div style={{ ...card, marginBottom: '24px' }}>
        <h2 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: '18px', letterSpacing: '0.02em' }}>
          Send Volume · Last 30 Days
        </h2>
        {isLoading ? (
          <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--theme-text-dim)', fontSize: 13 }}>Loading…</div>
        ) : stats?.dailyVolume?.length ? (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={stats.dailyVolume} margin={{ top: 0, right: 8, left: -28, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.04)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: 'var(--theme-text-dim)' }}
                axisLine={false} tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 10, fill: 'var(--theme-text-dim)' }}
                axisLine={false} tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(138,180,248,0.08)' }} />
              <Bar dataKey="count" fill="#8ab4f8" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ height: 180, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <p style={{ fontSize: 13, color: 'var(--theme-text-dim)' }}>No outreach sends yet</p>
            <p style={{ fontSize: 12, color: 'var(--theme-text-dim)', opacity: 0.7 }}>
              Toggle "Mark as Outreach" when sending from the CRM email compose window
            </p>
          </div>
        )}
      </div>

      {/* Campaigns Table */}
      <div style={card}>
        <h2 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-primary)', marginBottom: '18px', letterSpacing: '0.02em' }}>
          Campaigns
        </h2>
        {isLoading ? (
          <p style={{ fontSize: 13, color: 'var(--theme-text-dim)', padding: '20px 0' }}>Loading…</p>
        ) : stats?.campaigns?.length ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {['Campaign', 'Sent', 'Opened', 'Open Rate', 'Bounced', 'Last Sent'].map(h => (
                  <th key={h} style={{
                    textAlign: 'left',
                    padding: '0 12px 10px',
                    fontSize: 10,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                    color: 'var(--theme-text-dim)',
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.campaigns.map((c, i) => (
                <tr
                  key={i}
                  style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <td style={{ padding: '13px 12px', color: 'var(--theme-text-primary)', fontWeight: 500 }}>{c.campaignName}</td>
                  <td style={{ padding: '13px 12px', color: 'var(--theme-text-muted)' }}>{c.sent.toLocaleString()}</td>
                  <td style={{ padding: '13px 12px', color: 'var(--theme-text-muted)' }}>{c.opened.toLocaleString()}</td>
                  <td style={{ padding: '13px 12px' }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: '2px 8px', borderRadius: 20,
                      background: c.openRate >= 20 ? 'rgba(52,211,153,0.12)' : 'rgba(255,255,255,0.05)',
                      color: c.openRate >= 20 ? '#34d399' : 'var(--theme-text-muted)',
                      fontSize: 11, fontWeight: 600,
                    }}>
                      {c.openRate}%
                    </span>
                  </td>
                  <td style={{ padding: '13px 12px' }}>
                    {c.bounced > 0 ? (
                      <span style={{ color: '#f87171', fontWeight: 600 }}>{c.bounced}</span>
                    ) : (
                      <span style={{ color: 'var(--theme-text-dim)' }}>0</span>
                    )}
                  </td>
                  <td style={{ padding: '13px 12px', color: 'var(--theme-text-dim)', fontSize: 12 }}>
                    {c.lastSent ? new Date(c.lastSent).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div style={{ padding: '40px 0', textAlign: 'center' }}>
            <p style={{ fontSize: 14, color: 'var(--theme-text-muted)', marginBottom: 8 }}>No campaigns yet</p>
            <p style={{ fontSize: 12, color: 'var(--theme-text-dim)' }}>
              When you send emails with the Outreach toggle on, they'll appear here grouped by campaign name.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
