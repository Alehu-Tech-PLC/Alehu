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

type Role = { id: number; name: string };
type User = { id: number; username: string; email: string; role: string | null; role_id: number | null; is_active: boolean; created_at: string };

const ROLE_ICONS: Record<string, string> = {
  admin: '🛡️', parent: '👨‍👩‍👧', police_officer: '👮', user: '👤',
};

export default function AdminUsersPage() {
  const [users, setUsers]           = useState<User[]>([]);
  const [roles, setRoles]           = useState<Role[]>([]);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');
  const [search, setSearch]         = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [editUser, setEditUser]     = useState<User | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [sortField, setSortField]   = useState<'username' | 'created_at'>('created_at');
  const [sortDir, setSortDir]       = useState<'asc' | 'desc'>('desc');

  const load = useCallback(() => {
    setLoading(true);
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    api<{ users: User[] }>(`/users${q}`)
      .then((r) => setUsers(r.data.users ?? []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [search]);

  useEffect(() => {
    load();
    api<{ roles: Role[] }>('/roles').then((r) => setRoles(r.data.roles ?? [])).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [search]);

  const filtered = users
    .filter((u) => roleFilter === 'all' || u.role === roleFilter)
    .sort((a, b) => {
      const av = a[sortField] ?? ''; const bv = b[sortField] ?? '';
      return sortDir === 'asc' ? av.toString().localeCompare(bv.toString()) : bv.toString().localeCompare(av.toString());
    });

  function toggleSort(field: 'username' | 'created_at') {
    if (sortField === field) setSortDir((d) => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(''); setSuccess('');
    try {
      await api('/users', {
        method: 'POST',
        body: JSON.stringify({
          username: f.get('username'), email: f.get('email'),
          password: f.get('password'),
          role_id: f.get('role_id') ? Number(f.get('role_id')) : null,
          is_active: true,
        }),
      });
      setSuccess('User created successfully.'); setShowCreate(false); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
  }

  async function handleUpdate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editUser) return;
    const f = new FormData(e.currentTarget);
    setError(''); setSuccess('');
    const payload: Record<string, unknown> = {
      username: f.get('username'), email: f.get('email'),
      role_id: f.get('role_id') ? Number(f.get('role_id')) : null,
      is_active: f.get('is_active') === 'true',
    };
    const pw = f.get('password') as string;
    if (pw?.trim()) payload.password = pw;
    try {
      await api(`/users/${editUser.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      setSuccess('User updated.'); setEditUser(null); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
  }

  async function handleDelete(id: number, name: string) {
    if (!confirm(`Deactivate "${name}"? They will lose access immediately.`)) return;
    setDeletingId(id);
    try {
      await api(`/users/${id}`, { method: 'DELETE' });
      setSuccess(`"${name}" deactivated.`); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setDeletingId(null); }
  }

  const SortIcon = ({ field }: { field: string }) => (
    <span className="ml-1 opacity-40">{sortField === field ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
  );

  return (
    <RoleDashboardShell requiredRole="admin" portalLabel="Admin portal" nav={nav} loginPath="/admin/login">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Users</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {filtered.length} user{filtered.length !== 1 ? 's' : ''} · Manage accounts and roles
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn gap-2">
          <span>+</span> New user
        </button>
      </div>

      {error   && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</div>}
      {success && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>✓ {success}</div>}

      {/* Search + filter toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--ink-muted)' }}>🔍</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username or email…"
            className="input pl-9" />
        </div>
        <div className="flex gap-1.5">
          {['all', ...roles.map((r) => r.name)].map((r) => (
            <button key={r} onClick={() => setRoleFilter(r)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-all ${roleFilter === r ? 'btn' : 'btn-ghost'}`}>
              {ROLE_ICONS[r] ?? ''} {r.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                <th className="px-5 py-3.5 text-left">
                  <button onClick={() => toggleSort('username')}
                    className="flex items-center text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}>
                    User <SortIcon field="username" />
                  </button>
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>Role</th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>Status</th>
                <th className="px-5 py-3.5 text-left">
                  <button onClick={() => toggleSort('created_at')}
                    className="flex items-center text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}>
                    Joined <SortIcon field="created_at" />
                  </button>
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
                  <span className="inline-block animate-pulse">Loading users…</span>
                </td></tr>
              )}
              {!loading && !filtered.length && (
                <tr><td colSpan={5} className="px-5 py-10 text-center">
                  <p className="text-2xl">👤</p>
                  <p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>No users match your search.</p>
                </td></tr>
              )}
              {filtered.map((u) => (
                <tr key={u.id}
                  className="group transition-colors"
                  style={{ borderBottom: '1px solid var(--border)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-2)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '')}>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                        style={{ background: 'var(--accent)' }}>
                        {u.username.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold" style={{ color: 'var(--ink)' }}>{u.username}</p>
                        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-full px-3 py-1 text-xs font-semibold capitalize"
                      style={{ background: 'var(--surface-2)', color: 'var(--ink)' }}>
                      {ROLE_ICONS[u.role ?? ''] ?? '👤'} {u.role?.replace('_', ' ') ?? '—'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full"
                        style={{ background: u.is_active ? 'var(--accent)' : 'var(--ink-muted)' }} />
                      <span className="text-xs font-semibold" style={{ color: u.is_active ? 'var(--accent-txt)' : 'var(--ink-muted)' }}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => setEditUser(u)}
                        className="rounded-xl px-3 py-1.5 text-xs font-semibold transition-all hover:scale-105"
                        style={{ background: 'var(--surface-2)', color: 'var(--ink)' }}>
                        ✎ Edit
                      </button>
                      <button onClick={() => handleDelete(u.id, u.username)} disabled={deletingId === u.id}
                        className="rounded-xl px-3 py-1.5 text-xs font-semibold transition-all hover:scale-105 disabled:opacity-40"
                        style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                        {deletingId === u.id ? '…' : '✕ Deactivate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      {showCreate && (
        <CrudModal title="Create new user" onClose={() => setShowCreate(false)}>
          <UserForm roles={roles} onSubmit={handleCreate} submitLabel="Create user" />
        </CrudModal>
      )}
      {editUser && (
        <CrudModal title={`Edit — ${editUser.username}`} onClose={() => setEditUser(null)}>
          <UserForm roles={roles} onSubmit={handleUpdate} submitLabel="Save changes" defaultValues={editUser} />
        </CrudModal>
      )}
    </RoleDashboardShell>
  );
}

function UserForm({ roles, onSubmit, submitLabel, defaultValues }: {
  roles: Role[];
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  defaultValues?: Partial<User>;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Username *
        <input required name="username" defaultValue={defaultValues?.username ?? ''} className="input mt-1" placeholder="john_doe" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Email *
        <input required type="email" name="email" defaultValue={defaultValues?.email ?? ''} className="input mt-1" placeholder="john@alehu.com" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Password {defaultValues ? <span style={{ color: 'var(--ink-muted)' }}>(leave blank to keep)</span> : '*'}
        <input type="password" name="password" required={!defaultValues} className="input mt-1" placeholder="Min 6 characters" />
      </label>
      <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
        Role
        <select name="role_id" defaultValue={defaultValues?.role_id ?? ''} className="input mt-1">
          <option value="">— No role —</option>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name.replace('_', ' ')}</option>)}
        </select>
      </label>
      {defaultValues && (
        <label className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
          Status
          <select name="is_active" defaultValue={String(defaultValues.is_active ?? true)} className="input mt-1">
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </label>
      )}
      <button type="submit" className="btn w-full py-3 text-base">{submitLabel}</button>
    </form>
  );
}
