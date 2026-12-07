'use client';

import { useEffect, useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { LocationMap } from '@/components/LocationMap';
import { api } from '@/lib/api';

const nav = [{ href: '/parent', label: 'My Children' }, { href: '/parent/alerts', label: 'Alerts' }, { href: '/parent/locations', label: 'Safe locations' }, { href: '/parent/manage', label: 'Manage family' }, { href: '/parent/map', label: 'Map' }];
type Device = { id: number; name: string; child_name: string | null; last_latitude: number | null; last_longitude: number | null; last_seen: string | null };
export default function ParentMapPage() {
  const [devices, setDevices] = useState<Device[]>([]); const [selected, setSelected] = useState<number | ''>(''); const [error, setError] = useState('');
  useEffect(() => { api<{ devices: Device[] }>('/dashboard/parent/summary').then(r => { setDevices(r.data.devices ?? []); setSelected(r.data.devices?.[0]?.id ?? ''); }).catch(e => setError(e.message)); }, []);
  const device = devices.find(item => item.id === selected);
  return <RoleDashboardShell requiredRole="parent" portalLabel="Parent portal" nav={nav} loginPath="/parent/login"><h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Family map</h1><p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>Latest authorized watch location. This is not a live-tracking guarantee.</p>{error && <p className="mt-4 text-sm" style={{ color: 'var(--danger)' }}>{error}</p>}<select className="input mt-5 max-w-md" value={selected} onChange={e => setSelected(e.target.value ? Number(e.target.value) : '')}>{devices.map(item => <option key={item.id} value={item.id}>{item.child_name ? `${item.child_name} — ` : ''}{item.name}</option>)}</select><div className="mt-5">{device ? <LocationMap label={device.name} latitude={device.last_latitude} longitude={device.last_longitude} /> : <div className="card p-8" style={{ color: 'var(--ink-muted)' }}>No linked watches yet.</div>}</div>{device?.last_seen && <p className="mt-3 text-xs" style={{ color: 'var(--ink-muted)' }}>Last device update: {new Date(device.last_seen).toLocaleString()}</p>}</RoleDashboardShell>;
}
