import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import toast from 'react-hot-toast';
import {
  Car, Plus, Warning, CheckCircle, Clock, Wrench, X, MagnifyingGlass,
  CalendarBlank, IdentificationCard, ArrowClockwise, Faders, CaretDown,
  CurrencyDollar, Receipt,
} from '@phosphor-icons/react';

// ─── types ────────────────────────────────────────────────────────────────────
interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number | null;
  color: string | null;
  plateNumber: string;
  chassisNumber: string | null;
  category: string;
  status: string;
  dailyRate: string | null;
  weeklyRate: string | null;
  monthlyRate: string | null;
  mulkiyaExpiry: string | null;
  insuranceExpiry: string | null;
  insuranceCompany: string | null;
  salikTag: string | null;
  currentRenterName: string | null;
  currentRenterPhone: string | null;
  rentalStartDate: string | null;
  rentalEndDate: string | null;
  notes: string | null;
  mileage: number | null;
  fuelType: string | null;
  transmission: string | null;
  seats: number | null;
  images: string[] | null;
  createdAt: string;
}

interface VehicleFine {
  id: string;
  vehicleId: string;
  fineType: string;
  amount: string;
  description: string | null;
  fineDate: string | null;
  status: string;
  paidDate: string | null;
  notes: string | null;
  createdAt: string;
}

const FINE_TYPES = ['traffic', 'salik', 'parking', 'other'];
const FINE_TYPE_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  traffic: { label: 'Traffic',  color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
  salik:   { label: 'Salik',    color: '#6366f1', bg: 'rgba(99,102,241,0.12)' },
  parking: { label: 'Parking',  color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
  other:   { label: 'Other',    color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
};

const BLANK_FINE = { fineType: 'traffic', amount: '', fineDate: '', description: '', notes: '' };

// ─── constants ────────────────────────────────────────────────────────────────
const CATEGORIES = ['economy', 'standard', 'suv', 'luxury', 'van'];
const STATUSES = ['available', 'rented', 'maintenance', 'inactive'];

const STATUS_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  available:   { bg: 'rgba(16,185,129,0.15)', text: '#10b981', label: 'Available' },
  rented:      { bg: 'rgba(59,130,246,0.15)', text: '#3b82f6', label: 'Rented' },
  maintenance: { bg: 'rgba(245,158,11,0.15)', text: '#f59e0b', label: 'Maintenance' },
  inactive:    { bg: 'rgba(107,114,128,0.15)', text: '#6b7280', label: 'Inactive' },
};

const CATEGORY_LABEL: Record<string, string> = {
  economy: 'Economy', standard: 'Standard', suv: 'SUV', luxury: 'Luxury', van: 'Van',
};

const BLANK: Partial<Vehicle> = {
  make: '', model: '', year: undefined as any, color: '', plateNumber: '', chassisNumber: '',
  category: 'economy', status: 'available', dailyRate: '', weeklyRate: '', monthlyRate: '',
  mulkiyaExpiry: '', insuranceExpiry: '', insuranceCompany: 'Gulf Insurance Group',
  salikTag: '', notes: '', fuelType: 'petrol', transmission: 'automatic', seats: 5,
  currentRenterName: '', currentRenterPhone: '', rentalStartDate: '', rentalEndDate: '',
  images: [],
};

// ─── helpers ──────────────────────────────────────────────────────────────────
function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

function fmt(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-AE', { day: '2-digit', month: 'short', year: 'numeric' });
}

function expiryBadge(dateStr: string | null | undefined) {
  const days = daysUntil(dateStr);
  if (days === null) return null;
  if (days < 0)   return { color: '#ef4444', bg: 'rgba(239,68,68,0.15)',   label: 'EXPIRED' };
  if (days <= 14) return { color: '#ef4444', bg: 'rgba(239,68,68,0.15)',   label: `${days}d left` };
  if (days <= 30) return { color: '#f59e0b', bg: 'rgba(245,158,11,0.15)', label: `${days}d left` };
  return null;
}

// ─── component ────────────────────────────────────────────────────────────────
const Fleet: React.FC = () => {
  const { user } = useAuth();
  const { request } = useApi();

  // All hooks must be declared before any conditional return (Rules of Hooks)
  const { data: allBranches = [] } = useQuery<any[]>({
    queryKey: ['/api/branches'],
    queryFn: () => apiRequest('/api/branches'),
    staleTime: 60000,
  });
  const isGroupLevel = !user?.branchId;
  const branchIndustry = useMemo(() => {
    if (!user?.branchId) return '';
    const b = (allBranches as any[]).find((x: any) => x.id === user.branchId);
    return b?.industry || '';
  }, [user?.branchId, allBranches]);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState<any>({ ...BLANK });
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Fines state
  const [finesVehicle, setFinesVehicle] = useState<Vehicle | null>(null);
  const [finesList, setFinesList] = useState<VehicleFine[]>([]);
  const [finesLoading, setFinesLoading] = useState(false);
  const [showAddFine, setShowAddFine] = useState(false);
  const [fineForm, setFineForm] = useState<typeof BLANK_FINE>({ ...BLANK_FINE });
  const [savingFine, setSavingFine] = useState(false);
  const [markingPaid, setMarkingPaid] = useState<string | null>(null);

  // Industry guard — only car_rental branches (and group-level admins) can access Fleet
  // Wait for branches to load before redirecting to avoid a false redirect on empty cache
  const canAccess = isGroupLevel || branchIndustry === 'car_rental';
  if (allBranches.length > 0 && !canAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  const openFines = async (v: Vehicle) => {
    setFinesVehicle(v);
    setFinesList([]);
    setShowAddFine(false);
    setFineForm({ ...BLANK_FINE });
    setFinesLoading(true);
    try {
      const data = await request(`/api/vehicles/${v.id}/fines`);
      setFinesList(data || []);
    } catch {
      toast.error('Failed to load fines');
    } finally {
      setFinesLoading(false);
    }
  };

  const handleAddFine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!finesVehicle) return;
    setSavingFine(true);
    try {
      const item = await request(`/api/vehicles/${finesVehicle.id}/fines`, {
        method: 'POST',
        body: JSON.stringify(fineForm),
      });
      setFinesList(prev => [item, ...prev]);
      setFineForm({ ...BLANK_FINE });
      setShowAddFine(false);
      toast.success('Fine recorded');
    } catch {
      toast.error('Failed to add fine');
    } finally {
      setSavingFine(false);
    }
  };

  const handleMarkPaid = async (fine: VehicleFine) => {
    setMarkingPaid(fine.id);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const updated = await request(`/api/vehicle-fines/${fine.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'paid', paidDate: today }),
      });
      setFinesList(prev => prev.map(f => f.id === fine.id ? updated : f));
      toast.success('Fine marked as paid');
    } catch {
      toast.error('Failed to update fine');
    } finally {
      setMarkingPaid(null);
    }
  };

  const fetchVehicles = async () => {
    setLoading(true);
    try {
      const data = await request('/api/vehicles');
      setVehicles(data || []);
    } catch {
      toast.error('Failed to load fleet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchVehicles(); }, []);

  const openNew = () => { setEditing(null); setForm({ ...BLANK }); setShowModal(true); };
  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setForm({
      ...v,
      mulkiyaExpiry: v.mulkiyaExpiry ? v.mulkiyaExpiry.slice(0, 10) : '',
      insuranceExpiry: v.insuranceExpiry ? v.insuranceExpiry.slice(0, 10) : '',
      rentalStartDate: v.rentalStartDate ? v.rentalStartDate.slice(0, 10) : '',
      rentalEndDate: v.rentalEndDate ? v.rentalEndDate.slice(0, 10) : '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const updated = await request(`/api/vehicles/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        setVehicles(vs => vs.map(v => v.id === editing.id ? updated : v));
        toast.success('Vehicle updated');
      } else {
        const created = await request('/api/vehicles', { method: 'POST', body: JSON.stringify(form) });
        setVehicles(vs => [...vs, created]);
        toast.success('Vehicle added');
      }
      setShowModal(false);
    } catch {
      toast.error('Failed to save vehicle');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this vehicle?')) return;
    try {
      await request(`/api/vehicles/${id}`, { method: 'DELETE' });
      setVehicles(vs => vs.filter(v => v.id !== id));
      toast.success('Vehicle removed');
    } catch {
      toast.error('Failed to delete vehicle');
    }
  };

  // ── computed stats ───────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total       = vehicles.length;
    const available   = vehicles.filter(v => v.status === 'available').length;
    const rented      = vehicles.filter(v => v.status === 'rented').length;
    const maintenance = vehicles.filter(v => v.status === 'maintenance').length;
    const expiringSoon = vehicles.filter(v => {
      const d = daysUntil(v.mulkiyaExpiry);
      return d !== null && d <= 30;
    }).length;
    return { total, available, rented, maintenance, expiringSoon };
  }, [vehicles]);

  const filtered = useMemo(() => vehicles.filter(v => {
    const q = search.toLowerCase();
    const matchQ = !q || v.plateNumber.toLowerCase().includes(q)
      || v.make.toLowerCase().includes(q) || v.model.toLowerCase().includes(q)
      || (v.chassisNumber || '').toLowerCase().includes(q)
      || (v.currentRenterName || '').toLowerCase().includes(q);
    const matchStatus = filterStatus === 'all' || v.status === filterStatus;
    const matchCat = filterCategory === 'all' || v.category === filterCategory;
    return matchQ && matchStatus && matchCat;
  }), [vehicles, search, filterStatus, filterCategory]);

  // ── styles ───────────────────────────────────────────────────────────────────
  const card: React.CSSProperties = {
    background: 'hsl(var(--surface-raised))',
    border: '1px solid hsl(var(--border-subtle))',
    borderRadius: 'var(--radius-lg)',
    padding: '20px',
  };
  const inp: React.CSSProperties = {
    width: '100%', padding: '8px 12px',
    background: 'hsl(var(--surface))', border: '1px solid hsl(var(--border))',
    borderRadius: 'var(--radius)', fontSize: '14px',
    color: 'hsl(var(--text-primary))', outline: 'none', boxSizing: 'border-box',
  };
  const lab: React.CSSProperties = {
    display: 'block', fontSize: '12px', fontWeight: 600,
    color: 'hsl(var(--text-secondary))', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em',
  };

  return (
    <div style={{ padding: '24px', minHeight: '100vh', background: 'hsl(var(--bg-primary))' }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: 'hsl(var(--text-primary))', margin: 0 }}>Fleet Management</h1>
          <p style={{ margin: '4px 0 0', fontSize: '14px', color: 'hsl(var(--text-secondary))' }}>
            {stats.total} vehicles · {stats.available} available · {stats.rented} rented
          </p>
        </div>
        <button
          onClick={openNew}
          style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '10px 18px', background: 'hsl(var(--accent))', color: '#fff',
            border: 'none', borderRadius: 'var(--radius)', fontSize: '14px', fontWeight: 600, cursor: 'pointer',
          }}
        >
          <Plus size={16} weight="bold" /> Add Vehicle
        </button>
      </div>

      {/* ── Summary cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        {[
          { label: 'Total Fleet',    value: stats.total,       color: '#3b82f6', icon: <Car size={20} /> },
          { label: 'Available',      value: stats.available,   color: '#10b981', icon: <CheckCircle size={20} /> },
          { label: 'Rented Out',     value: stats.rented,      color: '#6366f1', icon: <Clock size={20} /> },
          { label: 'Maintenance',    value: stats.maintenance, color: '#f59e0b', icon: <Wrench size={20} /> },
          { label: 'Expiring ≤30d',  value: stats.expiringSoon,color: '#ef4444', icon: <Warning size={20} /> },
        ].map(s => (
          <div key={s.label} style={{ ...card, display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: 40, height: 40, borderRadius: '10px', background: `${s.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: s.color, flexShrink: 0 }}>
              {s.icon}
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 700, color: s.color, lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: '12px', color: 'hsl(var(--text-secondary))', marginTop: '2px' }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Expiry alert banner ── */}
      {stats.expiringSoon > 0 && (
        <div style={{
          background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
          borderRadius: 'var(--radius)', padding: '12px 16px', marginBottom: '20px',
          display: 'flex', alignItems: 'center', gap: '10px',
        }}>
          <Warning size={18} color="#ef4444" weight="fill" />
          <span style={{ fontSize: '14px', color: '#ef4444', fontWeight: 600 }}>
            {stats.expiringSoon} vehicle{stats.expiringSoon !== 1 ? 's' : ''} with Mulkiya expiring within 30 days — action required
          </span>
        </div>
      )}

      {/* ── Filters ── */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <MagnifyingGlass size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'hsl(var(--text-muted))' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search plate, make, model…"
            style={{ ...inp, paddingLeft: '32px' }} />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inp, width: 'auto', minWidth: '130px' }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{STATUS_COLORS[s]?.label || s}</option>)}
        </select>
        <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} style={{ ...inp, width: 'auto', minWidth: '130px' }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABEL[c] || c}</option>)}
        </select>
        <button onClick={fetchVehicles} title="Refresh"
          style={{ ...inp, width: '38px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
          <ArrowClockwise size={16} />
        </button>
      </div>

      {/* ── Table ── */}
      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '48px', textAlign: 'center', color: 'hsl(var(--text-secondary))' }}>Loading fleet…</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '48px', textAlign: 'center', color: 'hsl(var(--text-secondary))' }}>No vehicles found.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
              <thead style={{ background: 'hsl(var(--surface-active))' }}>
                <tr>
                  {['Plate', 'Vehicle', 'Category', 'Status', 'Mulkiya Expiry', 'Insurance', 'Current Renter', 'Daily Rate', ''].map(h => (
                    <th key={h} style={{ padding: '12px 14px', textAlign: 'left', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'hsl(var(--text-secondary))', borderBottom: '1px solid hsl(var(--border))', whiteSpace: 'nowrap' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(v => {
                  const sc = STATUS_COLORS[v.status] || STATUS_COLORS.inactive;
                  const mulkBadge = expiryBadge(v.mulkiyaExpiry);
                  return (
                    <tr key={v.id} onClick={() => openEdit(v)} style={{ cursor: 'pointer', transition: 'background 0.1s' }}
                      onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'hsl(var(--surface-hover))'}
                      onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))', fontWeight: 700, color: 'hsl(var(--text-primary))', whiteSpace: 'nowrap' }}>
                        {v.plateNumber}
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                        <span style={{ fontWeight: 600, color: 'hsl(var(--text-primary))' }}>{v.make} {v.model}</span>
                        {v.year && <span style={{ color: 'hsl(var(--text-muted))', marginLeft: '6px', fontSize: '12px' }}>({v.year})</span>}
                        {v.chassisNumber && <div style={{ fontSize: '11px', color: 'hsl(var(--text-dim))', marginTop: '2px' }}>{v.chassisNumber}</div>}
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))', color: 'hsl(var(--text-secondary))' }}>
                        {CATEGORY_LABEL[v.category] || v.category}
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))' }}>
                        <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: sc.bg, color: sc.text }}>
                          {sc.label}
                        </span>
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))', whiteSpace: 'nowrap' }}>
                        <span style={{ color: mulkBadge ? mulkBadge.color : 'hsl(var(--text-primary))' }}>{fmt(v.mulkiyaExpiry)}</span>
                        {mulkBadge && (
                          <span style={{ marginLeft: '6px', fontSize: '10px', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', background: mulkBadge.bg, color: mulkBadge.color }}>
                            {mulkBadge.label}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))', fontSize: '13px', color: 'hsl(var(--text-secondary))', whiteSpace: 'nowrap' }}>
                        {v.insuranceCompany || '—'}
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))', fontSize: '13px' }}>
                        {v.currentRenterName
                          ? <span><span style={{ color: 'hsl(var(--text-primary))', fontWeight: 600 }}>{v.currentRenterName}</span>{v.currentRenterPhone && <div style={{ fontSize: '11px', color: 'hsl(var(--text-muted))' }}>{v.currentRenterPhone}</div>}</span>
                          : <span style={{ color: 'hsl(var(--text-dim))' }}>—</span>}
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))', color: 'hsl(var(--text-secondary))', whiteSpace: 'nowrap' }}>
                        {v.dailyRate ? `AED ${v.dailyRate}/d` : '—'}
                      </td>
                      <td style={{ padding: '12px 14px', borderBottom: '1px solid hsl(var(--border-subtle))' }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            onClick={() => openFines(v)}
                            title="View / add fines"
                            style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '4px 8px', background: 'rgba(99,102,241,0.1)', color: '#6366f1', border: 'none', borderRadius: '6px', fontSize: '11px', cursor: 'pointer', fontWeight: 600 }}
                          ><Receipt size={13} /> Fines</button>
                          <button
                            onClick={() => handleDelete(v.id)}
                            style={{ padding: '4px 8px', background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: 'none', borderRadius: '6px', fontSize: '11px', cursor: 'pointer', fontWeight: 600 }}
                          >Delete</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ── Fines Modal ── */}
      {finesVehicle && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}
          onClick={() => setFinesVehicle(null)}>
          <div style={{ background: 'hsl(var(--surface-raised))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius-xl)', width: '100%', maxWidth: '600px', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}
            onClick={e => e.stopPropagation()}>

            {/* Header */}
            <div style={{ padding: '18px 24px', borderBottom: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'hsl(var(--text-primary))' }}>
                  Traffic Fines — {finesVehicle.plateNumber}
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '13px', color: 'hsl(var(--text-secondary))' }}>
                  {finesVehicle.make} {finesVehicle.model} {finesVehicle.year ? `(${finesVehicle.year})` : ''}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  onClick={() => { setShowAddFine(true); setFineForm({ ...BLANK_FINE }); }}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '7px 14px', background: 'hsl(var(--accent))', color: '#fff', border: 'none', borderRadius: 'var(--radius)', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
                ><Plus size={14} weight="bold" /> Add Fine</button>
                <button onClick={() => setFinesVehicle(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'hsl(var(--text-muted))', padding: '4px' }}><X size={20} /></button>
              </div>
            </div>

            {/* Add fine form */}
            {showAddFine && (
              <form onSubmit={handleAddFine} style={{ padding: '16px 24px', borderBottom: '1px solid hsl(var(--border))', background: 'hsl(var(--surface))', flexShrink: 0 }}>
                <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'hsl(var(--text-secondary))', marginBottom: '12px' }}>New Fine</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                  <div>
                    <label style={lab}>Type</label>
                    <select style={inp} value={fineForm.fineType} onChange={e => setFineForm(f => ({ ...f, fineType: e.target.value }))}>
                      {FINE_TYPES.map(t => <option key={t} value={t}>{FINE_TYPE_LABELS[t]?.label || t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={lab}>Amount (AED) *</label>
                    <input style={inp} type="number" step="0.01" min="0" required value={fineForm.amount} onChange={e => setFineForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" />
                  </div>
                  <div>
                    <label style={lab}>Fine Date</label>
                    <input style={inp} type="date" value={fineForm.fineDate} onChange={e => setFineForm(f => ({ ...f, fineDate: e.target.value }))} />
                  </div>
                </div>
                <div style={{ marginBottom: '10px' }}>
                  <label style={lab}>Description</label>
                  <input style={inp} value={fineForm.description} onChange={e => setFineForm(f => ({ ...f, description: e.target.value }))} placeholder="e.g. Speed violation on Sheikh Zayed Road" />
                </div>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setShowAddFine(false)}
                    style={{ padding: '7px 14px', background: 'hsl(var(--surface-raised))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)', fontSize: '13px', cursor: 'pointer', color: 'hsl(var(--text-primary))' }}>
                    Cancel
                  </button>
                  <button type="submit" disabled={savingFine}
                    style={{ padding: '7px 14px', background: 'hsl(var(--accent))', color: '#fff', border: 'none', borderRadius: 'var(--radius)', fontSize: '13px', fontWeight: 600, cursor: savingFine ? 'not-allowed' : 'pointer', opacity: savingFine ? 0.7 : 1 }}>
                    {savingFine ? 'Saving…' : 'Record Fine'}
                  </button>
                </div>
              </form>
            )}

            {/* Summary bar */}
            {finesList.length > 0 && (
              <div style={{ padding: '10px 24px', borderBottom: '1px solid hsl(var(--border-subtle))', display: 'flex', gap: '20px', background: 'hsl(var(--surface))', flexShrink: 0 }}>
                {(() => {
                  const pending = finesList.filter(f => f.status === 'pending');
                  const paid    = finesList.filter(f => f.status === 'paid');
                  const totalPending = pending.reduce((s, f) => s + parseFloat(f.amount || '0'), 0);
                  const totalPaid    = paid.reduce((s, f) => s + parseFloat(f.amount || '0'), 0);
                  return (
                    <>
                      <div style={{ fontSize: '13px' }}>
                        <span style={{ color: 'hsl(var(--text-secondary))' }}>Outstanding: </span>
                        <span style={{ fontWeight: 700, color: '#ef4444' }}>AED {totalPending.toFixed(2)}</span>
                        <span style={{ color: 'hsl(var(--text-muted))', marginLeft: '4px', fontSize: '12px' }}>({pending.length} fine{pending.length !== 1 ? 's' : ''})</span>
                      </div>
                      <div style={{ fontSize: '13px' }}>
                        <span style={{ color: 'hsl(var(--text-secondary))' }}>Paid: </span>
                        <span style={{ fontWeight: 700, color: '#10b981' }}>AED {totalPaid.toFixed(2)}</span>
                        <span style={{ color: 'hsl(var(--text-muted))', marginLeft: '4px', fontSize: '12px' }}>({paid.length})</span>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* Fines list */}
            <div style={{ overflowY: 'auto', flex: 1, padding: '8px 0' }}>
              {finesLoading ? (
                <div style={{ padding: '32px', textAlign: 'center', color: 'hsl(var(--text-secondary))' }}>Loading fines…</div>
              ) : finesList.length === 0 ? (
                <div style={{ padding: '40px 24px', textAlign: 'center' }}>
                  <Receipt size={36} color="hsl(var(--text-muted))" style={{ marginBottom: '10px' }} />
                  <div style={{ color: 'hsl(var(--text-secondary))', fontSize: '14px' }}>No fines recorded for this vehicle</div>
                  <div style={{ color: 'hsl(var(--text-muted))', fontSize: '12px', marginTop: '4px' }}>Click "Add Fine" to log a traffic, salik, or parking fine</div>
                </div>
              ) : finesList.map(fine => {
                const ft = FINE_TYPE_LABELS[fine.fineType] || FINE_TYPE_LABELS.other;
                const isPaid = fine.status === 'paid';
                return (
                  <div key={fine.id} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '12px 24px', borderBottom: '1px solid hsl(var(--border-subtle))', opacity: isPaid ? 0.7 : 1 }}>
                    <div style={{ width: 36, height: 36, borderRadius: '8px', background: ft.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: ft.color, flexShrink: 0 }}>
                      <Receipt size={18} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: 'hsl(var(--text-primary))' }}>AED {parseFloat(fine.amount).toFixed(2)}</span>
                        <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: ft.bg, color: ft.color }}>{ft.label}</span>
                        {isPaid
                          ? <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: 'rgba(16,185,129,0.12)', color: '#10b981' }}>Paid</span>
                          : <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: 'rgba(239,68,68,0.12)', color: '#ef4444' }}>Pending</span>
                        }
                      </div>
                      {fine.description && <div style={{ fontSize: '12px', color: 'hsl(var(--text-secondary))', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{fine.description}</div>}
                      <div style={{ fontSize: '11px', color: 'hsl(var(--text-muted))', marginTop: '2px' }}>
                        {fine.fineDate ? `Issued: ${fine.fineDate}` : ''}
                        {fine.paidDate ? ` · Paid: ${fine.paidDate}` : ''}
                      </div>
                    </div>
                    {!isPaid && (
                      <button
                        onClick={() => handleMarkPaid(fine)}
                        disabled={markingPaid === fine.id}
                        style={{ padding: '5px 12px', background: 'rgba(16,185,129,0.1)', color: '#10b981', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: markingPaid === fine.id ? 'not-allowed' : 'pointer', flexShrink: 0, opacity: markingPaid === fine.id ? 0.6 : 1 }}
                      >
                        {markingPaid === fine.id ? '…' : 'Mark Paid'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Vehicle Edit Modal ── */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}
          onClick={() => setShowModal(false)}>
          <div style={{ background: 'hsl(var(--surface-raised))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius-xl)', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={e => e.stopPropagation()}>

            <div style={{ padding: '20px 24px', borderBottom: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'hsl(var(--text-primary))' }}>
                {editing ? 'Edit Vehicle' : 'Add Vehicle'}
              </h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'hsl(var(--text-muted))', padding: '4px' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleSave}>
              <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>

                {/* Row 1: Make / Model */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={lab}>Make *</label>
                    <input style={inp} value={form.make || ''} onChange={e => setForm({ ...form, make: e.target.value })} required placeholder="e.g. Mitsubishi" />
                  </div>
                  <div>
                    <label style={lab}>Model *</label>
                    <input style={inp} value={form.model || ''} onChange={e => setForm({ ...form, model: e.target.value })} required placeholder="e.g. Attrage" />
                  </div>
                </div>

                {/* Row 2: Year / Plate */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={lab}>Year</label>
                    <input style={inp} type="number" value={form.year || ''} onChange={e => setForm({ ...form, year: e.target.value })} placeholder="2025" />
                  </div>
                  <div>
                    <label style={lab}>Plate Number *</label>
                    <input style={inp} value={form.plateNumber || ''} onChange={e => setForm({ ...form, plateNumber: e.target.value })} required placeholder="e.g. 94108 DD" />
                  </div>
                </div>

                {/* Chassis */}
                <div>
                  <label style={lab}>Chassis Number</label>
                  <input style={inp} value={form.chassisNumber || ''} onChange={e => setForm({ ...form, chassisNumber: e.target.value })} placeholder="VIN / Chassis" />
                </div>

                {/* Row 3: Category / Status */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={lab}>Category</label>
                    <select style={inp} value={form.category || 'economy'} onChange={e => setForm({ ...form, category: e.target.value })}>
                      {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={lab}>Status</label>
                    <select style={inp} value={form.status || 'available'} onChange={e => setForm({ ...form, status: e.target.value })}>
                      {STATUSES.map(s => <option key={s} value={s}>{STATUS_COLORS[s]?.label || s}</option>)}
                    </select>
                  </div>
                </div>

                {/* Mulkiya / Insurance expiry */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={lab}>Mulkiya Expiry</label>
                    <input style={inp} type="date" value={form.mulkiyaExpiry || ''} onChange={e => setForm({ ...form, mulkiyaExpiry: e.target.value })} />
                  </div>
                  <div>
                    <label style={lab}>Insurance Expiry</label>
                    <input style={inp} type="date" value={form.insuranceExpiry || ''} onChange={e => setForm({ ...form, insuranceExpiry: e.target.value })} />
                  </div>
                </div>

                {/* Insurance company */}
                <div>
                  <label style={lab}>Insurance Company</label>
                  <input style={inp} value={form.insuranceCompany || ''} onChange={e => setForm({ ...form, insuranceCompany: e.target.value })} placeholder="e.g. Gulf Insurance Group" />
                </div>

                {/* Rates */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={lab}>Daily Rate (AED)</label>
                    <input style={inp} type="number" step="0.01" value={form.dailyRate || ''} onChange={e => setForm({ ...form, dailyRate: e.target.value })} placeholder="0.00" />
                  </div>
                  <div>
                    <label style={lab}>Weekly Rate (AED)</label>
                    <input style={inp} type="number" step="0.01" value={form.weeklyRate || ''} onChange={e => setForm({ ...form, weeklyRate: e.target.value })} placeholder="0.00" />
                  </div>
                  <div>
                    <label style={lab}>Monthly Rate (AED)</label>
                    <input style={inp} type="number" step="0.01" value={form.monthlyRate || ''} onChange={e => setForm({ ...form, monthlyRate: e.target.value })} placeholder="0.00" />
                  </div>
                </div>

                {/* Salik tag */}
                <div>
                  <label style={lab}>Salik Tag Number</label>
                  <input style={inp} value={form.salikTag || ''} onChange={e => setForm({ ...form, salikTag: e.target.value })} placeholder="Optional" />
                </div>

                {/* Renter section — only show when rented */}
                {form.status === 'rented' && (
                  <>
                    <div style={{ borderTop: '1px solid hsl(var(--border))', paddingTop: '12px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'hsl(var(--text-secondary))', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Current Rental</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div>
                          <label style={lab}>Renter Name</label>
                          <input style={inp} value={form.currentRenterName || ''} onChange={e => setForm({ ...form, currentRenterName: e.target.value })} />
                        </div>
                        <div>
                          <label style={lab}>Renter Phone</label>
                          <input style={inp} value={form.currentRenterPhone || ''} onChange={e => setForm({ ...form, currentRenterPhone: e.target.value })} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
                        <div>
                          <label style={lab}>Rental Start</label>
                          <input style={inp} type="date" value={form.rentalStartDate || ''} onChange={e => setForm({ ...form, rentalStartDate: e.target.value })} />
                        </div>
                        <div>
                          <label style={lab}>Rental End</label>
                          <input style={inp} type="date" value={form.rentalEndDate || ''} onChange={e => setForm({ ...form, rentalEndDate: e.target.value })} />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* Vehicle Photos */}
                <div>
                  <label style={lab}>Vehicle Photos</label>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      if (!files.length) return;
                      setUploadingImage(true);
                      try {
                        for (const file of files) {
                          if (file.size > 15 * 1024 * 1024) { toast.error(`${file.name} exceeds 15MB`); continue; }
                          const dataUrl = await new Promise<string>((resolve, reject) => {
                            const r = new FileReader();
                            r.onload = () => resolve(r.result as string);
                            r.onerror = reject;
                            r.readAsDataURL(file);
                          });
                          try {
                            const result = await request('/api/inventory/upload-image', {
                              method: 'POST',
                              body: JSON.stringify({ fileData: dataUrl, fileName: file.name, contentType: file.type }),
                            });
                            if (result?.url) setForm((prev: any) => ({ ...prev, images: [...(prev.images || []), result.url] }));
                          } catch { toast.error(`Failed to upload ${file.name}`); }
                        }
                      } finally {
                        setUploadingImage(false);
                        e.target.value = '';
                      }
                    }}
                  />
                  {(form.images || []).length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                      {(form.images as string[]).map((url, i) => (
                        <div key={i} style={{ position: 'relative', width: '80px', height: '80px', flexShrink: 0 }}>
                          <img src={url} alt="" style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '6px', border: '1px solid hsl(var(--border))' }} />
                          <button type="button" onClick={() => setForm((prev: any) => ({ ...prev, images: (prev.images as string[]).filter((_: string, j: number) => j !== i) }))}
                            style={{ position: 'absolute', top: '-6px', right: '-6px', width: '18px', height: '18px', borderRadius: '50%', background: '#ef4444', border: 'none', cursor: 'pointer', color: '#fff', fontSize: '12px', lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <button type="button" onClick={() => imageInputRef.current?.click()} disabled={uploadingImage}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: 'hsl(var(--surface))', border: '1px dashed hsl(var(--border))', borderRadius: 'var(--radius)', fontSize: '13px', color: 'hsl(var(--text-secondary))', cursor: uploadingImage ? 'not-allowed' : 'pointer', opacity: uploadingImage ? 0.6 : 1 }}>
                    {uploadingImage ? 'Uploading…' : '+ Add Photos'}
                  </button>
                </div>

                {/* Notes */}
                <div>
                  <label style={lab}>Notes</label>
                  <textarea style={{ ...inp, minHeight: '72px', resize: 'vertical' }} value={form.notes || ''} onChange={e => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>

              <div style={{ padding: '16px 24px', borderTop: '1px solid hsl(var(--border))', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setShowModal(false)}
                  style={{ padding: '9px 18px', background: 'hsl(var(--surface))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)', fontSize: '14px', fontWeight: 500, cursor: 'pointer', color: 'hsl(var(--text-primary))' }}>
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  style={{ padding: '9px 18px', background: 'hsl(var(--accent))', color: '#fff', border: 'none', borderRadius: 'var(--radius)', fontSize: '14px', fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1 }}>
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Fleet;
