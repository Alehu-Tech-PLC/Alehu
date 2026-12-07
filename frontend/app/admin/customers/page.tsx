'use client';

import { FormEvent, useEffect, useState, useCallback } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { CrudModal } from '@/components/CrudModal';
import { api } from '@/lib/api';

const nav = [
  { href: '/admin',           label: '⬡ Overview' },
  { href: '/admin/users',     label: '👥 Users' },
  { href: '/admin/devices',   label: '⌚ Devices' },
  { href: '/admin/customers', label: '🏫 Customers' },
  { href: '/admin/alerts',    label: '🔔 Alerts' },
];

type Customer = { id: number; name: string; email: string; phone: string | null; address: string | null; created_at: string };
type Device   = { id: number; name: string; customer_id: number | null; status: string; battery_level: number | null };

export default function AdminCustomersPage() {
  const [customers, setCustomers]   = useState<Customer[]>([]);
  const [devices, setDevices]       = useState<Device[]>([]);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');
  const [search, setSearch]         = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [deletingId, setDeletingId]     = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api<{ customers: Customer[] }>('/customers?per_page=100')
      .then((r) => setCustomers(r.data.customers ?? []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    api<{ devices: Device[] }>('/devices?per_page=100')
      .then((r) => setDevices(r.data.devices ?? []))
      .catch(() => {});
  }, []);

  const filtered = customers.filter((c) =>
    !search || c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase())
  );

  function deviceCount(customerId: number) {
    return devices.filter((d) => d.customer_id === customerId).length;
  }
  function onlineCount(customerId: number) {
    return devices.filter((d) => d.customer_id === customerId && d.status === 'active').length;
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(''); setSuccess('');
    try {
      await api('/customers', {
        method: 'POST',
        body: JSON.stringify({
          name: f.get('name'), email: f.get('email'),
          phone: f.get('phone') || null, address: f.get('address') || null,
        }),
      });
      setSuccess('Customer created.'); setShowCreate(false); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
  }

  async function handleUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editCustomer) return;
    const f = new FormData(e.currentTarget);
    setError(''); setSuccess('');
    try {
      await api(`/customers/${editCustomer.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: f.get('name'), email: f.get('email'),
          phone: f.get('phone') || null, address: f.get('address') || null,
        }),
      });
      setSuccess('Customer updated.'); setEditCustomer(null); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
  }

  async function handleDelete(id: number, name: string) {
    if (!confirm(`Delete "${name}"? All linked devices will be unassigned.`)) return;
    setDeletingId(id);
    try {
      await api(`/customers/${id}`, { method: 'DELETE' });
      setSuccess('Customer deleted.'); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setDeletingId(null); }
  }

  return (
    <RoleDashboardShell requiredRole="admin" portalLabel="Admin portal" nav={nav} loginPath="/admin/login">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Customers</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {filtered.length} organisation{filtered.length !== 1 ? 's' : ''} · Guardian groups and families
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn">+ New customer</button>
      </div>

      {error   && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</div>}
      {success && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>✓ {success}</div>}

      <div className="mt-5">
        <div className="relative max-w-sm">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--ink-muted)' }}>🔍</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…" className="input pl-9" />
        </div>
      </div>

      {/* Customer cards */}
      {loading ? (
        <p className="mt-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>Loading…</p>
      ) : !filtered.length ? (
        <div className="card mt-6 p-10 text-center">
          <p className="text-3xl">🏫</p>
          <p className="mt-3 text-sm" style={{ color: 'var(--ink-muted)' }}>No customers found.</p>
          <button onClick={() => setShowCreate(true)} className="btn mt-4">+ Create first customer</button>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const total  = deviceCount(c.id);
            const online = onlineCount(c.id);
            return (
              <article key={c.id} className="card p-6 transition-all hover:-translate-y-0.5">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl"
                    style={{ background: 'var(--accent-bg)' }}>🏫</div>
                  <div className="flex gap-1.5">
                    <button onClick={() => setEditCustomer(c)}
                      className="rounded-xl px-3 py-1 text-xs font-semibold transition-all hover:scale-105"
                      style={{ background: 'var(--surface-2)', color: 'var(--ink)' }}>✎</button>
                    <button onClick={() => handleDelete(c.id, c.name)} disabled={deletingId === c.id}
                      className="rounded-xl px-3 py-1 text-xs font-semibold transition-all hover:scale-105 disabled:opacity-40"
                      style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                      {deletingId === c.id ? '…' : '✕'}
                    </button>
                  </div>
                </div>

                {/* Info */}
                <h3 className="mt-3 font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>{c.name}</h3>
                <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>{c.email}</p>
                {c.phone && <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>📞 {c.phone}</p>}
                {c.address && <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>📍 {c.address}</p>}

                {/* Device stats */}
                <div className="mt-4 flex gap-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                  <div className="rounded-xl px-3 py-2 text-center flex-1"
                    style={{ background: 'var(--surface-2)' }}>
                    <p className="font-display text-2xl font-bold" style={{ color: 'var(--ink)' }}>{total}</p>
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Devices</p>
                  </div>
                  <div className="rounded-xl px-3 py-2 text-center flex-1"
                    style={{ background: online > 0 ? 'var(--accent-bg)' : 'var(--surface-2)' }}>
                    <p className="font-display text-2xl font-bold"
                      style={{ color: online > 0 ? 'var(--accent-txt)' : 'var(--ink-muted)' }}>{online}</p>
                    <p className="text-xs" style={{ color: online > 0 ? 'var(--accent-txt)' : 'var(--ink-muted)' }}>Online</p>
                  </div>
                  <div className="rounded-xl px-3 py-2 text-center flex-1"
                    style={{ background: 'var(--surface-2)' }}>
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Since</p>
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                      {new Date(c.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCreate && (
        <CrudModal title="New customer" onClose={() => setShowCreate(false)}>
          <CustomerForm onSubmit={handleCreate} submitLabel="Create customer" />
        </CrudModal>
      )}
      {editCustomer && (
        <CrudModal title={`Edit — ${editCustomer.name}`} onClose={() => setEditCustomer(null)}>
          <CustomerForm onSubmit={handleUpdate} submitLabel="Save changes" defaultValues={editCustomer} />
        </CrudModal>
      )}
    </RoleDashboardShell>
  );
}

function CustomerForm({ onSubmit, submitLabel, defaultValues }: {
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  defaultValues?: Partial<Customer>;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Organisation name *
        <input required name="name" defaultValue={defaultValues?.name ?? ''} className="input mt-1" placeholder="Sunshine Daycare" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Email *
        <input required type="email" name="email" defaultValue={defaultValues?.email ?? ''} className="input mt-1" placeholder="contact@organisation.et" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Phone
        <input name="phone" defaultValue={defaultValues?.phone ?? ''} className="input mt-1" placeholder="+251911000111" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Address
        <textarea name="address" rows={2} defaultValue={defaultValues?.address ?? ''} className="input mt-1 resize-none" placeholder="Addis Ababa, Ethiopia" />
      </label>
      <button type="submit" className="btn w-full py-3 text-base">{submitLabel}</button>
    </form>
  );
}
