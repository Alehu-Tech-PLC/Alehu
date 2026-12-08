'use client';

import { useCallback, useEffect, useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { api } from '@/lib/api';
import { LocationMap } from '@/components/LocationMap';

const nav = [
  { href: '/parent/locations', label: 'Safe locations' },
  { href: '/parent/manage', label: 'Manage family' },
  { href: '/parent/map', label: 'Map' },
  { href: '/parent',        label: '⬡ My Children' },
  { href: '/parent/alerts', label: '🔔 My Alerts' },
];

type DeviceRow = {
  id: number; name: string; status: string; battery_level: number | null;
  last_latitude: number | null; last_longitude: number | null; last_seen: string | null;
};
type AlertRow = {
  id: number; alert_type: string; severity: string; message: string;
  acknowledged: boolean; created_at: string;
};
type ParentSummary = {
  counts: { children: number; devices_online: number; open_alerts: number; critical_alerts: number };
  devices: DeviceRow[];
  recent_alerts: AlertRow[];
};

const SENSOR_ICONS: Record<string, string> = {
  fall: '⬇️', geofence: '📍', sos: '🆘', battery: '🔋', acoustic: '🎙️', impact: '💥',
};

function BatteryBar({ level }: { level: number | null }) {
  if (level === null) return <span style={{ color: 'var(--ink-muted)' }}>—</span>;
  const color = level <= 20 ? 'var(--danger)' : level <= 40 ? 'var(--warn)' : 'var(--accent)';
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
        <div className="h-full rounded-full" style={{ width: `${level}%`, background: color, transition: 'width 0.5s ease' }} />
      </div>
      <span className="text-xs font-bold" style={{ color }}>{level}%</span>
    </div>
  );
}

function TimeAgo({ date }: { date: string }) {
  const diff = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (diff < 60)   return <span>{diff}s ago</span>;
  if (diff < 3600) return <span>{Math.floor(diff / 60)}m ago</span>;
  if (diff < 86400) return <span>{Math.floor(diff / 3600)}h ago</span>;
  return <span>{Math.floor(diff / 86400)}d ago</span>;
}

export default function ParentDashboard() {
  const [data, setData]       = useState<ParentSummary | null>(null);
  const [error, setError]     = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const load = useCallback(() => {
    api<ParentSummary>('/dashboard/parent/summary')
      .then((r) => { setData(r.data); setLastRefresh(new Date()); })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const c = data?.counts;
  const hasCritical = (c?.critical_alerts ?? 0) > 0;

  return (
    <RoleDashboardShell requiredRole="parent" portalLabel="Parent portal" nav={nav} loginPath="/parent/login">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>My children</h1>
            {hasCritical && (
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                  style={{ background: 'var(--danger)' }} />
                <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: 'var(--danger)' }} />
              </span>
            )}
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            Refreshed {lastRefresh.toLocaleTimeString()} · Every 30 s
          </p>
        </div>
        <button onClick={load} className="btn-ghost px-4 py-2 text-sm">↻ Refresh</button>
      </div>

      {error && (
        <div className="mt-3 rounded-2xl px-4 py-3 text-sm"
          style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
          ⚠️ {error}
        </div>
      )}

      {/* Critical banner */}
      {hasCritical && (
        <div className="mt-4 flex items-center gap-4 rounded-2xl px-5 py-4"
          style={{ background: 'var(--danger)', color: '#fff' }}>
          <span className="text-2xl">🚨</span>
          <div>
            <p className="font-bold">{c?.critical_alerts} critical alert{c?.critical_alerts !== 1 ? 's' : ''}</p>
            <p className="text-sm opacity-80">Police officer portal notified automatically</p>
          </div>
        </div>
      )}

      {/* Stat tiles */}
      <div className="mt-5 grid gap-4 grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Wearables',   value: c?.children        ?? '—', icon: '⌚' },
          { label: 'Online now',  value: c?.devices_online  ?? '—', icon: '🟢' },
          { label: 'Open alerts', value: c?.open_alerts     ?? '—', icon: '🔔' },
          { label: 'Critical',    value: c?.critical_alerts ?? '—', icon: '🚨', hot: true },
        ].map(({ label, value, icon, hot }) => (
          <article key={label} className="rounded-3xl p-5"
            style={{
              background: hot && value !== '—' && value !== 0 ? 'var(--danger)' : 'var(--surface)',
              border: `1px solid ${hot && value !== '—' && value !== 0 ? 'transparent' : 'var(--border)'}`,
              boxShadow: '0 2px 12px var(--shadow)',
            }}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: hot && value !== '—' && value !== 0 ? 'rgba(255,255,255,0.7)' : 'var(--ink-muted)' }}>
                {label}
              </p>
              <span className="text-lg">{icon}</span>
            </div>
            <p className="mt-2 font-display text-3xl font-bold"
              style={{ color: hot && value !== '—' && value !== 0 ? '#fff' : 'var(--ink)' }}>
              {value}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        {/* Wearable cards */}
        <section>
          <h2 className="font-display text-xl font-semibold mb-3" style={{ color: 'var(--ink)' }}>Wearables</h2>
          {!data?.devices?.length && (
            <div className="card p-8 text-center">
              <p className="text-3xl">⌚</p>
              <p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>No wearables linked to your account.</p>
            </div>
          )}
          <div className="space-y-3">
            {(data?.devices ?? []).map((d) => {
              const mapsUrl = d.last_latitude && d.last_longitude
                ? `https://www.google.com/maps?q=${d.last_latitude},${d.last_longitude}` : null;
              return (
                <div key={d.id} className="card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl text-xl"
                        style={{ background: 'var(--accent-bg)' }}>⌚</div>
                      <div>
                        <p className="font-semibold" style={{ color: 'var(--ink)' }}>{d.name}</p>
                        <span className="rounded-full px-2 py-0.5 text-xs font-semibold capitalize"
                          style={{
                            background: d.status === 'active' ? 'var(--accent-bg)' : 'var(--surface-2)',
                            color: d.status === 'active' ? 'var(--accent-txt)' : 'var(--ink-muted)',
                          }}>
                          {d.status}
                        </span>
                      </div>
                    </div>
                    <BatteryBar level={d.battery_level} />
                  </div>

                  {/* GPS */}
                  {d.last_latitude && d.last_longitude ? (
                    <div className="mt-3 rounded-xl px-3 py-2.5" style={{ background: 'var(--surface-2)' }}>
                      <p className="text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>Last known position</p>
                      <p className="mt-0.5 font-mono text-xs" style={{ color: 'var(--ink)' }}>
                        {d.last_latitude.toFixed(6)}, {d.last_longitude.toFixed(6)}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button onClick={() => navigator.clipboard.writeText(`${d.last_latitude}, ${d.last_longitude}`)}
                          className="rounded-lg px-2 py-0.5 text-xs font-semibold"
                          style={{ background: 'var(--border)', color: 'var(--ink-muted)' }}>
                          Copy
                        </button>
                        {mapsUrl && (
                          <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
                            className="rounded-lg px-2 py-0.5 text-xs font-semibold"
                            style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>
                            🗺 Open in Maps
                          </a>
                        )}
                      </div>
                      {d.last_seen && (
                        <p className="mt-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                          Pinged <TimeAgo date={d.last_seen} /> · {new Date(d.last_seen).toLocaleString()}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs" style={{ color: 'var(--ink-muted)' }}>No GPS data yet</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Alert timeline */}
        <section>
          <h2 className="font-display text-xl font-semibold mb-3" style={{ color: 'var(--ink)' }}>Alert timeline</h2>
          {!data?.recent_alerts?.length ? (
            <div className="card p-8 text-center">
              <p className="text-3xl">✅</p>
              <p className="mt-2 font-display text-lg" style={{ color: 'var(--ink)' }}>All clear</p>
              <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>No open alerts for your children.</p>
            </div>
          ) : (
            <div className="card p-5">
              <div className="space-y-0">
                {(data?.recent_alerts ?? []).map((a, i) => (
                  <div key={a.id} className="flex gap-4">
                    {/* Timeline line */}
                    <div className="flex flex-col items-center">
                      <div className="mt-1.5 h-3 w-3 rounded-full shrink-0"
                        style={{
                          background: a.severity === 'critical' ? 'var(--danger)'
                            : a.severity === 'warning' ? 'var(--warn)' : 'var(--border)',
                        }} />
                      {i < (data?.recent_alerts?.length ?? 0) - 1 && (
                        <div className="mt-1 flex-1 w-px" style={{ background: 'var(--border)', minHeight: 24 }} />
                      )}
                    </div>

                    {/* Content */}
                    <div className="pb-5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm">{SENSOR_ICONS[a.alert_type] ?? '⚡'}</span>
                        <span className="text-xs font-bold uppercase"
                          style={{
                            color: a.severity === 'critical' ? 'var(--danger)'
                              : a.severity === 'warning' ? 'var(--warn)' : 'var(--ink-muted)',
                          }}>
                          {a.severity}
                        </span>
                        <span className="text-xs capitalize" style={{ color: 'var(--ink-muted)' }}>{a.alert_type}</span>
                        {a.acknowledged && <span className="badge text-xs ml-auto">✓</span>}
                      </div>
                      <p className="mt-0.5 text-sm" style={{ color: 'var(--ink)' }}>{a.message}</p>
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                        <TimeAgo date={a.created_at} /> · {new Date(a.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
      <section className="card mt-6 p-5"><h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>Latest authorized location</h2><p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>Shown only when a linked watch has sent GPS coordinates.</p><div className="mt-4">{data?.devices?.[0] ? <LocationMap label={data.devices[0].name} latitude={data.devices[0].last_latitude} longitude={data.devices[0].last_longitude} /> : <p style={{ color: 'var(--ink-muted)' }}>Link a watch to see its latest location.</p>}</div></section>
    </RoleDashboardShell>
  );
}
