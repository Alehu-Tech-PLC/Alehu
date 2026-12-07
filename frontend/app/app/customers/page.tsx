'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { DashboardShell } from '@/components/DashboardShell';
import { CrudModal } from '@/components/CrudModal';
import { api, Customer } from '@/lib/api';

export default function CustomersPage() {
  const [customers, setCustomers]       = useState<Customer[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [success, setSuccess]           = useState('');
  const [search, setSearch]             = useState('');
  const [sortBy, setSortBy]             = useState<'name' | 'id'>('name');
  const [showCreate, setShowCreate]     = useState(false);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [deletingId, setDeletingId]     = useState<number | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api<{ customers: Customer[] }>('/customers?per_page=100')
      .then((r) => setCustomers(r.data.customers ?? []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => customers
    .filter((c) => !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone ?? '').toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name) : a.id - b.id),
    [customers, search, sortBy]
  );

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
    if (!confirm(`Delete "${name}"?`)) return;
    setDeletingId(id);
    try {
      await api(`/customers/${id}`, { method: 'DELETE' });
      setSuccess('Customer deleted.'); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setDeletingId(null); }
  }

  // Generate a consistent color avatar per name
  const avatarColor = (name: string) => {
    const colors = ['#E8637A', '#D4943A', '#7B61FF', '#00B5A5', '#E8637A'];
    return colors[name.charCodeAt(0) % colors.length];
  };

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Guardians</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {filtered.length} organisation{filtered.length !== 1 ? 's' : ''} · Schools, daycares and families
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn">+ Add guardian</button>
      </div>

      {error   && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</div>}
      {success && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>✓ {success}</div>}

      {/* Toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] max-w-sm flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--ink-muted)' }}>🔍</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, phone…" className="input pl-9" />
        </div>
        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
          Sort:
          <div className="flex gap-1.5">
            {(['name', 'id'] as const).map((s) => (
              <button key={s} onClick={() => setSortBy(s)}
                className={`rounded-full px-3 py-1.5 capitalize font-semibold transition-all ${sortBy === s ? 'btn' : 'btn-ghost'}`}>
                {s === 'name' ? 'A–Z' : 'Newest'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card animate-pulse p-5">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl" style={{ background: 'var(--border)' }} />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded-full" style={{ background: 'var(--border)' }} />
                  <div className="h-3 w-1/2 rounded-full" style={{ background: 'var(--border)' }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Customer cards */}
      {!loading && !filtered.length && (
        <div className="card mt-6 p-10 text-center">
          <p className="text-3xl">🏫</p>
          <p className="mt-3 font-display text-xl" style={{ color: 'var(--ink)' }}>No guardians found</p>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {search ? 'Try a different search term.' : 'Add your first guardian organisation.'}
          </p>
          {!search && <button onClick={() => setShowCreate(true)} className="btn mt-4">+ Add guardian</button>}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => (
            <article key={c.id} className="card p-5 transition-all hover:-translate-y-0.5">
              <div className="flex items-start gap-3">
                {/* Color avatar */}
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white"
                  style={{ background: avatarColor(c.name) }}>
                  {c.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-display text-lg font-semibold" style={{ color: 'var(--ink)' }}>
                    {c.name}
                  </h3>
                  <a href={`mailto:${c.email}`} className="truncate text-sm transition-colors hover:text-[var(--accent)]"
                    style={{ color: 'var(--ink-muted)' }}>
                    {c.email}
                  </a>
                </div>
              </div>

              {(c.phone || c.address) && (
                <div className="mt-3 space-y-1 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                  {c.phone && (
                    <p className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      <span>📞</span> {c.phone}
                    </p>
                  )}
                  {c.address && (
                    <p className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
                      <span>📍</span> <span className="truncate">{c.address}</span>
                    </p>
                  )}
                </div>
              )}

              <div className="mt-4 flex gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                <button onClick={() => setEditCustomer(c)} className="btn-ghost flex-1 py-1.5 text-xs">✎ Edit</button>
                <button onClick={() => handleDelete(c.id, c.name)} disabled={deletingId === c.id}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                  style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                  {deletingId === c.id ? '…' : '✕'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {showCreate && (
        <CrudModal title="Add guardian" onClose={() => setShowCreate(false)}>
          <CustomerForm onSubmit={handleCreate} submitLabel="Create guardian" />
        </CrudModal>
      )}
      {editCustomer && (
        <CrudModal title={`Edit — ${editCustomer.name}`} onClose={() => setEditCustomer(null)}>
          <CustomerForm onSubmit={handleUpdate} submitLabel="Save changes" defaultValues={editCustomer} />
        </CrudModal>
      )}
    </DashboardShell>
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
        <input required type="email" name="email" defaultValue={defaultValues?.email ?? ''} className="input mt-1" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Phone
        <input name="phone" defaultValue={defaultValues?.phone ?? ''} className="input mt-1" placeholder="+251911000111" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Address
        <textarea name="address" rows={2} defaultValue={defaultValues?.address ?? ''} className="input mt-1 resize-none" />
      </label>
      <button type="submit" className="btn w-full py-3 text-base">{submitLabel}</button>
    </form>
  );
}
