'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { api } from '@/lib/api';

const nav = [{ href: '/parent', label: 'My Children' }, { href: '/parent/alerts', label: 'Alerts' }, { href: '/parent/locations', label: 'Safe locations' }, { href: '/parent/manage', label: 'Manage family' }, { href: '/parent/map', label: 'Map' }];
type Child = { id: number; name: string };
type SafeLocation = { id: number; name: string; address: string | null; latitude: number; longitude: number; radius_meters: number; child_ids: number[] };

export default function SafeLocationsPage() {
  const [children, setChildren] = useState<Child[]>([]);
  const [locations, setLocations] = useState<SafeLocation[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: '', address: '', latitude: '', longitude: '', radius_meters: '100' });
  const load = useCallback(async () => {
    try {
      const [childResult, locationResult] = await Promise.all([
        api<{ children: Child[] }>('/dashboard/parent/children'),
        api<{ safe_locations: SafeLocation[] }>('/dashboard/parent/safe-locations'),
      ]);
      setChildren(childResult.data.children ?? []); setLocations(locationResult.data.safe_locations ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load safe locations.'); }
  }, []);
  useEffect(() => { load(); }, [load]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const payload = { ...form, latitude: Number(form.latitude), longitude: Number(form.longitude), radius_meters: Number(form.radius_meters), child_ids: selected };
      await api(editingId ? `/dashboard/parent/safe-locations/${editingId}` : '/dashboard/parent/safe-locations', { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      setForm({ name: '', address: '', latitude: '', longitude: '', radius_meters: '100' }); setSelected([]); setEditingId(null); await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the location.'); }
    finally { setSaving(false); }
  }
  async function removeLocation(id: number) {
    if (!confirm('Remove this safe location?')) return;
    try { await api(`/dashboard/parent/safe-locations/${id}`, { method: 'DELETE' }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not remove the location.'); }
  }
  function editLocation(location: SafeLocation) { setEditingId(location.id); setForm({ name: location.name, address: location.address ?? '', latitude: String(location.latitude), longitude: String(location.longitude), radius_meters: String(location.radius_meters) }); setSelected(location.child_ids); }
  return <RoleDashboardShell requiredRole="parent" portalLabel="Parent portal" nav={nav} loginPath="/parent/login">
    <div><h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Safe locations</h1><p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>Save trusted places for the children you manage.</p></div>
    {error && <p className="mt-4 rounded-xl p-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</p>}
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <form onSubmit={submit} className="card space-y-4 p-5"><div className="flex items-center justify-between"><h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>{editingId ? 'Edit trusted place' : 'Add trusted place'}</h2>{editingId && <button type="button" onClick={() => { setEditingId(null); setForm({ name: '', address: '', latitude: '', longitude: '', radius_meters: '100' }); setSelected([]); }} className="text-xs" style={{ color: 'var(--accent)' }}>Cancel</button>}</div>
        <input className="input w-full" required placeholder="Name, e.g. Home" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <input className="input w-full" placeholder="Address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
        <div className="grid grid-cols-2 gap-3"><input className="input w-full" required type="number" step="any" placeholder="Latitude" value={form.latitude} onChange={e => setForm({ ...form, latitude: e.target.value })} /><input className="input w-full" required type="number" step="any" placeholder="Longitude" value={form.longitude} onChange={e => setForm({ ...form, longitude: e.target.value })} /></div>
        <label className="block text-sm" style={{ color: 'var(--ink-muted)' }}>Safe-zone radius (m)<input className="input mt-1 w-full" type="number" min="25" max="5000" value={form.radius_meters} onChange={e => setForm({ ...form, radius_meters: e.target.value })} /></label>
        <fieldset><legend className="text-sm font-medium" style={{ color: 'var(--ink)' }}>Applies to</legend><div className="mt-2 flex flex-wrap gap-2">{children.map(child => <label key={child.id} className="rounded-full px-3 py-1 text-sm" style={{ background: 'var(--surface-2)', color: 'var(--ink)' }}><input className="mr-1.5" type="checkbox" checked={selected.includes(child.id)} onChange={() => setSelected(current => current.includes(child.id) ? current.filter(id => id !== child.id) : [...current, child.id])} />{child.name}</label>)}</div></fieldset>
        <button disabled={saving} className="btn w-full disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Update safe location' : 'Save safe location'}</button>
      </form>
      <section className="space-y-3">{locations.length === 0 && <div className="card p-8 text-center" style={{ color: 'var(--ink-muted)' }}>No safe locations saved yet.</div>}{locations.map(location => <article key={location.id} className="card p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold" style={{ color: 'var(--ink)' }}>📍 {location.name}</h2><p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>{location.address || 'Address not provided'}</p></div><div className="flex gap-3"><button onClick={() => editLocation(location)} className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>Edit</button><button onClick={() => removeLocation(location.id)} className="text-xs font-semibold" style={{ color: 'var(--danger)' }}>Remove</button></div></div><div className="mt-3 flex items-center justify-between"><p className="text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>{location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</p><a href={`https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=16/${location.latitude}/${location.longitude}`} target="_blank" rel="noreferrer" className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>Open map</a></div></article>)}</section>
    </div>
  </RoleDashboardShell>;
}
