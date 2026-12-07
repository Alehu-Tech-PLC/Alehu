'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { DashboardShell } from '@/components/DashboardShell';
import { CrudModal } from '@/components/CrudModal';
import { api, Device, Customer } from '@/lib/api';

type Health = { score: number; grade: string; label: string };
type DeviceWithHealth = Device & { health?: Health };

function BatteryBar({ level }: { level: number | null }) {
  if (level === null) return <span style={{ color: 'var(--ink-muted)' }}>—</span>;
  const color = level <= 20 ? 'var(--danger)' : level <= 40 ? 'var(--warn)' : 'var(--accent)';
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${level}%`, background: color }} />
      </div>
      <span className="text-xs font-bold" style={{ color }}>{level}%</span>
    </div>
  );
}

function HealthBadge({ health }: { health?: Health }) {
  if (!health) return null;
  const color = health.score >= 80 ? 'var(--accent)' : health.score >= 50 ? 'var(--warn)' : 'var(--danger)';
  const bg    = health.score >= 80 ? 'var(--accent-bg)' : health.score >= 50 ? 'var(--warn-bg)' : 'var(--danger-bg)';
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-bold"
      style={{ background: bg, color }}>
      {health.grade} · {health.score}
    </span>
  );
}

const STATUS_OPTS = ['active', 'inactive', 'maintenance', 'offline'];
const TYPE_OPTS   = ['wearable', 'bracelet', 'necklace', 'ring', 'other'];

export default function DevicesPage() {
  const [devices, setDevices]       = useState<DeviceWithHealth[]>([]);
  const [customers, setCustomers]   = useState<Customer[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [view, setView]             = useState<'cards' | 'table'>('cards');
  const [showCreate, setShowCreate] = useState(false);
  const [editDevice, setEditDevice] = useState<DeviceWithHealth | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      api<{ devices: Device[] }>('/devices?per_page=100'),
      api<{ devices: { device_id: number; health: Health }[] }>('/dashboard/health-scores'),
    ])
      .then(([devRes, healthRes]) => {
        const healthMap: Record<number, Health> = {};
        (healthRes.data.devices ?? []).forEach((h) => { healthMap[h.device_id] = h.health; });
        const enriched = (devRes.data.devices ?? []).map((d) => ({ ...d, health: healthMap[d.id] }));
        setDevices(enriched);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
    api<{ customers: Customer[] }>('/customers?per_page=100')
      .then((r) => setCustomers(r.data.customers ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => devices.filter((d) => {
    const q = search.toLowerCase();
    const matchSearch = !q || d.name.toLowerCase().includes(q) || d.serial_number.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' || d.status === statusFilter;
    return matchSearch && matchStatus;
  }), [devices, search, statusFilter]);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(''); setSuccess('');
    try {
      await api('/devices', {
        method: 'POST',
        body: JSON.stringify({
          name: f.get('name'), serial_number: f.get('serial_number'),
          device_type: f.get('device_type') || 'wearable',
          status: f.get('status') || 'active',
          firmware_version: f.get('firmware_version') || null,
          battery_level: f.get('battery_level') ? Number(f.get('battery_level')) : null,
          customer_id: f.get('customer_id') ? Number(f.get('customer_id')) : null,
        }),
      });
      setSuccess('Device registered.'); setShowCreate(false); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
  }

  async function handleUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editDevice) return;
    const f = new FormData(e.currentTarget);
    setError(''); setSuccess('');
    try {
      await api(`/devices/${editDevice.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: f.get('name'), serial_number: f.get('serial_number'),
          device_type: f.get('device_type') || null,
          status: f.get('status'),
          firmware_version: f.get('firmware_version') || null,
          battery_level: f.get('battery_level') ? Number(f.get('battery_level')) : null,
          customer_id: f.get('customer_id') ? Number(f.get('customer_id')) : null,
        }),
      });
      setSuccess('Device updated.'); setEditDevice(null); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
  }

  async function handleDelete(id: number, name: string) {
    if (!confirm(`Delete "${name}"? This also deletes its alerts.`)) return;
    setDeletingId(id);
    try {
      await api(`/devices/${id}`, { method: 'DELETE' });
      setSuccess('Device deleted.'); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setDeletingId(null); }
  }

  const statusColor = (s: string) => ({
    active:      { bg: 'var(--accent-bg)',  color: 'var(--accent-txt)' },
    inactive:    { bg: 'var(--surface-2)',  color: 'var(--ink-muted)' },
    maintenance: { bg: 'var(--warn-bg)',    color: 'var(--warn)' },
    offline:     { bg: 'var(--danger-bg)',  color: 'var(--danger)' },
  }[s] ?? { bg: 'var(--surface-2)', color: 'var(--ink-muted)' });

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Wearables</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {filtered.length} device{filtered.length !== 1 ? 's' : ''} · Fleet management
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn">+ Register wearable</button>
      </div>

      {error   && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</div>}
      {success && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>✓ {success}</div>}

      {/* Toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] max-w-sm flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--ink-muted)' }}>🔍</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or serial…" className="input pl-9" />
        </div>
        <div className="flex gap-1.5">
          {['all', ...STATUS_OPTS].map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-all ${statusFilter === s ? 'btn' : 'btn-ghost'}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-1.5">
          {(['cards', 'table'] as const).map((v) => (
            <button key={v} onClick={() => setView(v)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize ${view === v ? 'btn' : 'btn-ghost'}`}>
              {v === 'cards' ? '⊞' : '☰'} {v}
            </button>
          ))}
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card animate-pulse p-5">
              <div className="h-4 w-2/3 rounded-full" style={{ background: 'var(--border)' }} />
              <div className="mt-3 h-3 w-1/2 rounded-full" style={{ background: 'var(--border)' }} />
              <div className="mt-4 h-2 w-full rounded-full" style={{ background: 'var(--border)' }} />
            </div>
          ))}
        </div>
      )}

      {/* Cards view */}
      {!loading && view === 'cards' && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {!filtered.length && (
            <div className="card col-span-3 p-10 text-center">
              <p className="text-3xl">⌚</p>
              <p className="mt-3 text-sm" style={{ color: 'var(--ink-muted)' }}>No devices match your search.</p>
            </div>
          )}
          {filtered.map((d) => {
            const sc = statusColor(d.status);
            const customer = customers.find((c) => c.id === d.customer_id);
            const mapsUrl  = d.last_latitude && d.last_longitude
              ? `https://www.google.com/maps?q=${d.last_latitude},${d.last_longitude}` : null;
            return (
              <article key={d.id} className="card p-5 transition-all hover:-translate-y-0.5">
                <div className="flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl text-2xl"
                    style={{ background: 'var(--accent-bg)' }}>⌚</div>
                  <span className="rounded-full px-2.5 py-0.5 text-xs font-bold capitalize"
                    style={{ background: sc.bg, color: sc.color }}>{d.status}</span>
                </div>
                <h3 className="mt-3 font-semibold" style={{ color: 'var(--ink)' }}>{d.name}</h3>
                <p className="font-mono text-xs" style={{ color: 'var(--ink-muted)' }}>{d.serial_number}</p>
                {customer && <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>🏫 {customer.name}</p>}

                <div className="mt-3 space-y-2">
                  <BatteryBar level={d.battery_level} />
                  {d.health && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Health</span>
                      <HealthBadge health={d.health} />
                    </div>
                  )}
                </div>

                {d.last_latitude && d.last_longitude && (
                  <a href={mapsUrl ?? '#'} target="_blank" rel="noopener noreferrer"
                    className="mt-2 flex items-center gap-1 text-xs"
                    style={{ color: 'var(--accent)' }}>
                    📍 {d.last_latitude.toFixed(4)}, {d.last_longitude.toFixed(4)}
                  </a>
                )}

                <div className="mt-4 flex gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                  <button onClick={() => setEditDevice(d)} className="btn-ghost flex-1 py-1.5 text-xs">✎ Edit</button>
                  <button onClick={() => handleDelete(d.id, d.name)} disabled={deletingId === d.id}
                    className="rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                    style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                    {deletingId === d.id ? '…' : '✕'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Table view */}
      {!loading && view === 'table' && (
        <div className="card mt-5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                  {['Device', 'Serial', 'Status', 'Battery', 'Health', 'Customer', 'Actions'].map((h) => (
                    <th key={h} className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider"
                      style={{ color: 'var(--ink-muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {!filtered.length && (
                  <tr><td colSpan={7} className="px-5 py-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>No devices found.</td></tr>
                )}
                {filtered.map((d) => {
                  const sc = statusColor(d.status);
                  const customer = customers.find((c) => c.id === d.customer_id);
                  return (
                    <tr key={d.id} style={{ borderBottom: '1px solid var(--border)' }}
                      className="transition-colors"
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-2)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = '')}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span>⌚</span>
                          <div>
                            <p className="font-semibold" style={{ color: 'var(--ink)' }}>{d.name}</p>
                            {d.last_latitude && <p className="text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>📍 {d.last_latitude.toFixed(3)}, {d.last_longitude?.toFixed(3)}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs" style={{ color: 'var(--ink-muted)' }}>{d.serial_number}</td>
                      <td className="px-5 py-4">
                        <span className="rounded-full px-2.5 py-0.5 text-xs font-bold capitalize"
                          style={{ background: sc.bg, color: sc.color }}>{d.status}</span>
                      </td>
                      <td className="px-5 py-4"><BatteryBar level={d.battery_level} /></td>
                      <td className="px-5 py-4"><HealthBadge health={d.health} /></td>
                      <td className="px-5 py-4 text-xs" style={{ color: 'var(--ink-muted)' }}>{customer?.name ?? '—'}</td>
                      <td className="px-5 py-4">
                        <div className="flex gap-2">
                          <button onClick={() => setEditDevice(d)}
                            className="rounded-xl px-3 py-1.5 text-xs font-semibold"
                            style={{ background: 'var(--surface-2)', color: 'var(--ink)' }}>✎ Edit</button>
                          <button onClick={() => handleDelete(d.id, d.name)} disabled={deletingId === d.id}
                            className="rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                            style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                            {deletingId === d.id ? '…' : '✕'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCreate && (
        <CrudModal title="Register wearable" onClose={() => setShowCreate(false)}>
          <DeviceForm customers={customers} onSubmit={handleCreate} submitLabel="Register" />
        </CrudModal>
      )}
      {editDevice && (
        <CrudModal title={`Edit — ${editDevice.name}`} onClose={() => setEditDevice(null)}>
          <DeviceForm customers={customers} onSubmit={handleUpdate} submitLabel="Save changes" defaultValues={editDevice} />
        </CrudModal>
      )}
    </DashboardShell>
  );
}

function DeviceForm({ customers, onSubmit, submitLabel, defaultValues }: {
  customers: Customer[];
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  defaultValues?: Partial<Device>;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Device name *
        <input required name="name" defaultValue={defaultValues?.name ?? ''} className="input mt-1" placeholder="Alehu Band — Maya" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Serial number *
        <input required name="serial_number" defaultValue={defaultValues?.serial_number ?? ''} className="input mt-1 font-mono" placeholder="ALH-BAND-006" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
          Type
          <select name="device_type" defaultValue={defaultValues?.device_type ?? 'wearable'} className="input mt-1">
            {TYPE_OPTS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
          Status
          <select name="status" defaultValue={defaultValues?.status ?? 'active'} className="input mt-1">
            {STATUS_OPTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
          Firmware
          <input name="firmware_version" defaultValue={defaultValues?.firmware_version ?? ''} className="input mt-1" placeholder="1.0.4" />
        </label>
        <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
          Battery %
          <input type="number" min={0} max={100} name="battery_level" defaultValue={defaultValues?.battery_level ?? ''} className="input mt-1" />
        </label>
      </div>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Assign to customer
        <select name="customer_id" defaultValue={defaultValues?.customer_id ?? ''} className="input mt-1">
          <option value="">— None —</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <button type="submit" className="btn w-full py-3 text-base">{submitLabel}</button>
    </form>
  );
}
