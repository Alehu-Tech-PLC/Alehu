'use client';

import { useCallback, useEffect, useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { api } from '@/lib/api';

const nav = [
  { href: '/parent', label: 'My Children' },
  { href: '/parent/alerts', label: 'Alerts' },
  { href: '/parent/locations', label: 'Safe locations' },
  { href: '/parent/manage', label: 'Manage family' },
  { href: '/parent/map', label: 'Map' },
];

type Device = { id: number; name: string; child_name: string | null };
type Alert = { id: number; alert_type: string; severity: string; message: string; acknowledged: boolean; device_id: number | null; created_at: string };

export default function ParentAlertsPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [deviceId, setDeviceId] = useState<number | ''>('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const suffix = deviceId === '' ? '' : `&device_id=${deviceId}`;
      const result = await api<{ alerts: Alert[] }>('/dashboard/parent/alerts?per_page=50' + suffix);
      setAlerts(result.data.alerts ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load alert history.'); }
    finally { setLoading(false); }
  }, [deviceId]);

  useEffect(() => { api<{ devices: Device[] }>('/dashboard/parent/summary').then(r => setDevices(r.data.devices ?? [])); }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <RoleDashboardShell requiredRole="parent" portalLabel="Parent portal" nav={nav} loginPath="/parent/login">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Alert history</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>Every alert from your linked watches.</p></div>
        <select className="input w-full sm:w-64" value={deviceId} onChange={e => setDeviceId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">All children and watches</option>
          {devices.map(device => <option key={device.id} value={device.id}>{device.child_name ? `${device.child_name} — ` : ''}{device.name}</option>)}
        </select>
      </div>
      {error && <p className="mt-5 rounded-xl p-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</p>}
      <div className="mt-6 space-y-3">
        {loading && <p style={{ color: 'var(--ink-muted)' }}>Loading alerts…</p>}
        {!loading && alerts.length === 0 && <div className="card p-8 text-center" style={{ color: 'var(--ink-muted)' }}>No alerts for this selection.</div>}
        {alerts.map(alert => <article key={alert.id} className="card flex gap-3 p-4" style={{ borderColor: alert.severity === 'critical' ? 'var(--danger)' : undefined }}>
          <span>{alert.severity === 'critical' ? '🚨' : alert.severity === 'warning' ? '⚠️' : 'ℹ️'}</span>
          <div><p className="font-semibold capitalize" style={{ color: 'var(--ink)' }}>{alert.alert_type}</p><p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>{alert.message}</p>
            <p className="mt-2 text-xs" style={{ color: 'var(--ink-muted)' }}>{new Date(alert.created_at).toLocaleString()} · {alert.acknowledged ? 'Acknowledged' : 'Open'}</p></div>
        </article>)}
      </div>
    </RoleDashboardShell>
  );
}
