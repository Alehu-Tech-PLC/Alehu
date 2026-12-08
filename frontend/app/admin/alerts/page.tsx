'use client';

import { useEffect, useState, useCallback } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { api } from '@/lib/api';

const nav = [
  { href: '/admin',           label: '⬡ Overview' },
  { href: '/admin/users',     label: '👥 Users' },
  { href: '/admin/devices',   label: '⌚ Devices' },
  { href: '/admin/customers', label: '🏫 Customers' },
  { href: '/admin/alerts',    label: '🔔 Alerts' },
];

type AlertItem = {
  id: number; alert_type: string; severity: string; message: string;
  acknowledged: boolean; device_id: number | null; customer_id: number | null; created_at: string;
};

type Escalation = {
  id: number; device_id: number; device_name: string; serial_number: string;
  last_latitude: number | null; last_longitude: number | null;
  sensor_types: string[]; sensor_count: number; event_count: number;
  threat_level: 'HIGH' | 'CRITICAL'; alerts: AlertItem[]; latest_alert: string;
  status: 'active' | 'acknowledged'; assigned_officer_id: number | null; response_deadline_at: string | null;
};
type Officer = { id: number; username: string; station_name: string | null; phone: string | null };

const SENSOR_ICONS: Record<string, string> = {
  fall: '⬇️', geofence: '📍', sos: '🆘', battery: '🔋',
  acoustic: '🎙️', impact: '💥', distress: '😱',
};

export default function AdminAlertsPage() {
  const [alerts, setAlerts]           = useState<AlertItem[]>([]);
  const [escalations, setEscalations] = useState<Escalation[]>([]);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [success, setSuccess]         = useState('');
  const [filter, setFilter]           = useState<'all' | 'open' | 'critical' | 'sos'>('all');
  const [actionId, setActionId]       = useState<number | null>(null);
  const [window, setWindow]           = useState(5);
  const [officers, setOfficers]       = useState<Officer[]>([]);
  const [officerId, setOfficerId]     = useState<number | ''>('');

  const load = useCallback(() => {
    setLoading(true);
    const qMap: Record<string, string> = {
      all: '', open: '?acknowledged=false',
      critical: '?acknowledged=false', sos: '?acknowledged=false',
    };
    const q = qMap[filter] ?? '';
    api<{ alerts: AlertItem[] }>(`/alerts?per_page=100${q ? '&' + q.slice(1) : ''}`)
      .then((r) => {
        let items = r.data.alerts ?? [];
        if (filter === 'critical') items = items.filter((a) => a.severity === 'critical');
        if (filter === 'sos')      items = items.filter((a) => a.alert_type === 'sos');
        setAlerts(items);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));

    // Load escalations
    api<{ escalations: Escalation[] }>(`/dashboard/police/escalations?window=${window}`)
      .then((r) => setEscalations(r.data.escalations ?? []))
      .catch(() => {});
    api<{ officers: Officer[] }>('/dashboard/admin/police-officers')
      .then((r) => setOfficers(r.data.officers ?? []))
      .catch(() => {});
  }, [filter, window]);

  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  async function acknowledge(id: number) {
    setActionId(id); setError(''); setSuccess('');
    try {
      await api(`/alerts/${id}/acknowledge`, { method: 'POST' });
      setSuccess('Alert acknowledged.'); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setActionId(null); }
  }

  async function deleteAlert(id: number) {
    if (!confirm('Delete this alert permanently?')) return;
    setActionId(id); setError(''); setSuccess('');
    try {
      await api(`/alerts/${id}`, { method: 'DELETE' });
      setSuccess('Alert deleted.'); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setActionId(null); }
  }

  async function reassignEmergency(escalationId: number) {
    if (officerId === '') { setError('Select an eligible police officer first.'); return; }
    const reason = prompt('Why is this emergency being reassigned?');
    if (!reason?.trim()) { setError('A reassignment reason is required.'); return; }
    setActionId(escalationId); setError('');
    try {
      await api(`/dashboard/admin/escalations/${escalationId}/reassign`, { method: 'POST', body: JSON.stringify({ officer_id: officerId, reason: reason.trim() }) });
      setSuccess('Emergency reassigned and kept active.'); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not reassign emergency.'); }
    finally { setActionId(null); }
  }

  const icon = (s: string) => s === 'critical' ? '🚨' : s === 'warning' ? '⚠️' : 'ℹ️';
  const officerName = (id: number | null) => officers.find(officer => officer.id === id)?.username ?? (id ? `Officer #${id}` : 'Manual dispatch needed');

  return (
    <RoleDashboardShell requiredRole="admin" portalLabel="Admin portal" nav={nav} loginPath="/admin/login">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Alerts</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {alerts.length} alert{alerts.length !== 1 ? 's' : ''} · Live feed, refreshes every 20 s
          </p>
        </div>
        <button onClick={load} className="btn-ghost px-4 py-2 text-sm">↻ Refresh</button>
      </div>

      {error   && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</div>}
      {success && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>✓ {success}</div>}
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl p-3" style={{ background: 'var(--surface-2)' }}>
        <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>Reassign to</span>
        <select className="input min-w-64 py-2 text-sm" value={officerId} onChange={e => setOfficerId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">Select eligible officer</option>
          {officers.map(officer => <option key={officer.id} value={officer.id}>{officer.username}{officer.station_name ? ` — ${officer.station_name}` : ''}</option>)}
        </select>
        <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Location shown is the registered station/service location, not live tracking.</span>
      </div>

      {/* ── Multi-sensor escalation banner ── */}
      {escalations.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                style={{ background: 'var(--danger)' }} />
              <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: 'var(--danger)' }} />
            </span>
            <h2 className="font-bold text-sm uppercase tracking-widest" style={{ color: 'var(--danger)' }}>
              🚨 Multi-sensor escalation — {escalations.length} device{escalations.length > 1 ? 's' : ''} at risk
            </h2>
          </div>
          {escalations.map((esc) => (
            <div key={esc.id} className="rounded-2xl p-5"
              style={{
                background: esc.threat_level === 'CRITICAL' ? 'var(--danger)' : 'var(--danger-bg)',
                border: '1px solid rgba(192,40,56,0.30)',
              }}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-black tracking-wider text-white"
                      style={{ background: esc.threat_level === 'CRITICAL' ? 'rgba(0,0,0,0.3)' : 'var(--danger)' }}>
                      {esc.threat_level}
                    </span>
                    <p className="font-bold" style={{ color: esc.threat_level === 'CRITICAL' ? '#fff' : 'var(--ink)' }}>
                      {esc.device_name}
                    </p>
                    <p className="font-mono text-xs" style={{ color: esc.threat_level === 'CRITICAL' ? 'rgba(255,255,255,0.7)' : 'var(--ink-muted)' }}>
                      {esc.serial_number}
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {esc.sensor_types.map((s) => (
                      <span key={s} className="rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
                        style={{ background: 'rgba(255,255,255,0.20)', color: esc.threat_level === 'CRITICAL' ? '#fff' : 'var(--ink)' }}>
                        {SENSOR_ICONS[s] ?? '⚡'} {s}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-xs"
                    style={{ color: esc.threat_level === 'CRITICAL' ? 'rgba(255,255,255,0.7)' : 'var(--ink-muted)' }}>
                    {esc.sensor_count} sensors · {esc.event_count} events ·
                    {esc.last_latitude ? ` 📍 ${esc.last_latitude.toFixed(4)}, ${esc.last_longitude?.toFixed(4)}` : ' No GPS'}
                  </p>
                  <p className="mt-1 text-xs" style={{ color: esc.threat_level === 'CRITICAL' ? 'rgba(255,255,255,0.8)' : 'var(--ink-muted)' }}>
                    Assigned: {officerName(esc.assigned_officer_id)} · {esc.response_deadline_at ? `Response by ${new Date(esc.response_deadline_at).toLocaleTimeString()}` : 'No location-based assignment available'}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="text-xs" style={{ color: esc.threat_level === 'CRITICAL' ? '#fff' : 'var(--ink-muted)' }}>
                    {esc.status === 'acknowledged' ? 'Officer acknowledged' : esc.response_deadline_at && new Date(esc.response_deadline_at) < new Date() ? 'Response overdue' : 'Awaiting acknowledgement'}
                  </span>
                  <button onClick={() => reassignEmergency(esc.id)} disabled={actionId === esc.id}
                  className="shrink-0 rounded-full px-5 py-2 text-sm font-bold transition-all hover:scale-105 disabled:opacity-60"
                  style={{ background: '#fff', color: 'var(--danger)' }}>
                  {actionId === esc.id ? 'Reassigning…' : 'Reassign officer'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filter + window */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex gap-1.5">
          {(['all', 'open', 'critical', 'sos'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-all ${filter === f ? 'btn' : 'btn-ghost'}`}>
              {f === 'critical' ? '🚨' : f === 'sos' ? '🆘' : f === 'open' ? '🔔' : '📋'} {f}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs" style={{ color: 'var(--ink-muted)' }}>
          Escalation window:
          <select value={window} onChange={(e) => setWindow(Number(e.target.value))}
            className="input py-1 text-xs w-20">
            {[2, 5, 10, 15, 30].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
        </div>
      </div>

      {/* Alerts table */}
      <div className="card mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                {['Severity', 'Type', 'Message', 'Status', 'Time', 'Actions'].map((h) => (
                  <th key={h} className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
                  <span className="inline-block animate-pulse">Loading…</span>
                </td></tr>
              )}
              {!loading && !alerts.length && (
                <tr><td colSpan={6} className="px-5 py-10 text-center">
                  <p className="text-2xl">✅</p>
                  <p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>No alerts in this category.</p>
                </td></tr>
              )}
              {alerts.map((a) => (
                <tr key={a.id} style={{ borderBottom: '1px solid var(--border)' }}
                  className="transition-colors"
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-2)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '')}>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="text-base">{icon(a.severity)}</span>
                      <span className="rounded-full px-2.5 py-0.5 text-xs font-bold capitalize"
                        style={{
                          background: a.severity === 'critical' ? 'var(--danger-bg)' : a.severity === 'warning' ? 'var(--warn-bg)' : 'var(--surface-2)',
                          color: a.severity === 'critical' ? 'var(--danger)' : a.severity === 'warning' ? 'var(--warn)' : 'var(--ink-muted)',
                        }}>
                        {a.severity}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase"
                      style={{ background: 'var(--surface-2)', color: 'var(--ink-muted)' }}>
                      {SENSOR_ICONS[a.alert_type] ?? '⚡'} {a.alert_type}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 max-w-[240px]" style={{ color: 'var(--ink)' }}>
                    <p className="truncate">{a.message}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={a.acknowledged ? 'badge text-xs' : 'badge-warn badge text-xs'}>
                      {a.acknowledged ? '✓ Acknowledged' : '● Open'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {new Date(a.created_at).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex gap-2">
                      {!a.acknowledged && (
                        <button onClick={() => acknowledge(a.id)} disabled={actionId === a.id}
                          className="rounded-xl px-3 py-1.5 text-xs font-semibold transition-all hover:scale-105 disabled:opacity-40"
                          style={{ background: 'var(--surface-2)', color: 'var(--ink)' }}>
                          {actionId === a.id ? '…' : '✓ Ack'}
                        </button>
                      )}
                      <button onClick={() => deleteAlert(a.id)} disabled={actionId === a.id}
                        className="rounded-xl px-3 py-1.5 text-xs font-semibold transition-all hover:scale-105 disabled:opacity-40"
                        style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                        {actionId === a.id ? '…' : '✕'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
