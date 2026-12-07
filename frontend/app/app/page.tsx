'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { DashboardShell } from '@/components/DashboardShell';
import { api } from '@/lib/api';

type Health = { score: number; grade: string; label: string };
type DeviceWithHealth = {
  id: number; name: string; serial_number: string; status: string;
  battery_level: number | null; last_latitude: number | null;
  last_longitude: number | null; last_seen: string | null;
  health?: Health;
};
type AlertItem = {
  id: number; alert_type: string; severity: string; message: string;
  acknowledged: boolean; created_at: string;
};
type DashboardSummary = {
  counts: {
    devices: number; customers: number; alerts_open: number;
    alerts_critical: number; devices_online: number; fleet_health: number;
  };
  devices: DeviceWithHealth[];
  recent_alerts: AlertItem[];
};
type NotifCounts = { critical: number; open: number; sos: number; recent: number; has_new: boolean };

const SENSOR_ICONS: Record<string, string> = {
  fall: '⬇️', geofence: '📍', sos: '🆘', battery: '🔋', acoustic: '🎙️', impact: '💥',
};

function HealthRing({ score }: { score: number }) {
  const r = 20; const circ = 2 * Math.PI * r;
  const fill = circ - (circ * score) / 100;
  const color = score >= 80 ? 'var(--accent)' : score >= 50 ? 'var(--warn)' : 'var(--danger)';
  return (
    <svg width="52" height="52" viewBox="0 0 52 52">
      <circle cx="26" cy="26" r={r} fill="none" strokeWidth="5" stroke="var(--border)" />
      <circle cx="26" cy="26" r={r} fill="none" strokeWidth="5" stroke={color}
        strokeDasharray={circ} strokeDashoffset={fill}
        strokeLinecap="round" transform="rotate(-90 26 26)"
        style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
      <text x="26" y="30" textAnchor="middle" fontSize="11" fontWeight="700"
        fill={color} fontFamily="system-ui">{score}</text>
    </svg>
  );
}

function BatteryBar({ level }: { level: number | null }) {
  if (level === null) return <span style={{ color: 'var(--ink-muted)' }}>—</span>;
  const color = level <= 20 ? 'var(--danger)' : level <= 40 ? 'var(--warn)' : 'var(--accent)';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-14 overflow-hidden rounded-full" style={{ background: 'var(--border)' }}>
        <div className="h-full rounded-full" style={{ width: `${level}%`, background: color, transition: 'width 0.5s ease' }} />
      </div>
      <span className="text-xs font-bold" style={{ color }}>{level}%</span>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  }
  return (
    <button onClick={copy} className="rounded-lg px-2 py-0.5 text-xs font-semibold transition-all"
      style={{ background: copied ? 'var(--accent-bg)' : 'var(--surface-2)', color: copied ? 'var(--accent-txt)' : 'var(--ink-muted)' }}>
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  );
}

export default function GuardianDashboard() {
  const [data, setData]       = useState<DashboardSummary | null>(null);
  const [notifs, setNotifs]   = useState<NotifCounts | null>(null);
  const [error, setError]     = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [copied, setCopied]   = useState<number | null>(null);

  const load = useCallback(() => {
    api<DashboardSummary>('/dashboard/summary')
      .then((r) => { setData(r.data); setLastRefresh(new Date()); })
      .catch((e) => setError(e.message));
    api<NotifCounts>('/dashboard/notifications')
      .then((r) => setNotifs(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  const c = data?.counts;
  const hasCritical = (c?.alerts_critical ?? 0) > 0;
  const fleetHealth = c?.fleet_health ?? 0;
  const fleetColor  = fleetHealth >= 80 ? 'var(--accent)' : fleetHealth >= 50 ? 'var(--warn)' : 'var(--danger)';

  return (
    <DashboardShell>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>
              Safety overview
            </h1>
            {notifs?.has_new && (
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                  style={{ background: 'var(--danger)' }} />
                <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: 'var(--danger)' }} />
              </span>
            )}
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            Refreshed {lastRefresh.toLocaleTimeString()} · Auto-updates every 30 s
          </p>
        </div>
        <button onClick={load} className="btn-ghost px-4 py-2 text-sm">↻ Refresh now</button>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl px-4 py-3 text-sm"
          style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
          ⚠️ {error} — Make sure Flask is running on port 5000.
        </div>
      )}

      {/* Critical banner */}
      {hasCritical && (
        <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl px-5 py-4"
          style={{ background: 'var(--danger)', color: '#fff' }}>
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚨</span>
            <div>
              <p className="font-bold">{c?.alerts_critical} critical alert{c?.alerts_critical !== 1 ? 's' : ''} need attention</p>
              <p className="text-sm opacity-80">Police officer portal has been notified automatically</p>
            </div>
          </div>
          <Link href="/app/alerts"
            className="shrink-0 rounded-full px-4 py-2 text-sm font-bold"
            style={{ background: '#fff', color: 'var(--danger)' }}>
            View alerts →
          </Link>
        </div>
      )}

      {/* Stat tiles */}
      <div className="mt-5 grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Wearables',    value: c?.devices          ?? '—', icon: '⌚' },
          { label: 'Online',       value: c?.devices_online   ?? '—', icon: '🟢' },
          { label: 'Guardians',    value: c?.customers        ?? '—', icon: '👨‍👩‍👧' },
          { label: 'Open alerts',  value: c?.alerts_open      ?? '—', icon: '🔔' },
          { label: 'Critical',     value: c?.alerts_critical  ?? '—', icon: '🚨', hot: true },
          { label: 'Fleet health', value: c?.fleet_health !== undefined ? `${c.fleet_health}` : '—', icon: '💪', isHealth: true },
        ].map(({ label, value, icon, hot, isHealth }) => (
          <article key={label} className="relative overflow-hidden rounded-3xl p-4"
            style={{
              background: hot && value !== '—' && value !== 0 ? 'var(--danger-bg)' : 'var(--surface)',
              border: `1px solid ${hot && value !== '—' && value !== 0 ? 'rgba(192,40,56,0.25)' : 'var(--border)'}`,
              boxShadow: '0 2px 12px var(--shadow)',
            }}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>{label}</p>
              <span className="text-base">{icon}</span>
            </div>
            <p className="mt-2 font-display text-3xl font-bold"
              style={{ color: hot && value !== '—' && value !== 0 ? 'var(--danger)' : isHealth ? fleetColor : 'var(--ink)' }}>
              {value}{isHealth && value !== '—' ? '/100' : ''}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-5">
        {/* Alert feed — 3 cols */}
        <section className="card col-span-3 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>Live alert feed</h2>
            <Link href="/app/alerts" className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              View all →
            </Link>
          </div>
          <div className="mt-4 space-y-2">
            {!data?.recent_alerts?.length && (
              <div className="py-8 text-center">
                <p className="text-3xl">✅</p>
                <p className="mt-2 text-sm" style={{ color: 'var(--ink-muted)' }}>All clear — no recent alerts.</p>
              </div>
            )}
            {(data?.recent_alerts ?? []).map((a) => (
              <div key={a.id} className="flex items-start gap-3 rounded-2xl px-4 py-3"
                style={{
                  background: a.severity === 'critical' ? 'var(--danger-bg)' : a.severity === 'warning' ? 'var(--warn-bg)' : 'var(--surface-2)',
                  border: `1px solid ${a.severity === 'critical' ? 'rgba(192,40,56,0.20)' : 'var(--border)'}`,
                }}>
                <span className="mt-0.5 text-lg shrink-0">
                  {SENSOR_ICONS[a.alert_type] ?? (a.severity === 'critical' ? '🚨' : '⚠️')}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase"
                      style={{ color: a.severity === 'critical' ? 'var(--danger)' : a.severity === 'warning' ? 'var(--warn)' : 'var(--ink-muted)' }}>
                      {a.severity}
                    </span>
                    <span className="text-xs capitalize" style={{ color: 'var(--ink-muted)' }}>{a.alert_type}</span>
                    {a.acknowledged && <span className="ml-auto text-xs" style={{ color: 'var(--ink-muted)' }}>✓</span>}
                  </div>
                  <p className="mt-0.5 truncate text-sm" style={{ color: 'var(--ink)' }}>{a.message}</p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                    {new Date(a.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Device health — 2 cols */}
        <section className="card col-span-2 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>Wearable health</h2>
            <Link href="/app/devices" className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              Manage →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {!data?.devices?.length && (
              <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>No devices registered.</p>
            )}
            {(data?.devices ?? []).map((d) => (
              <div key={d.id} className="flex items-center gap-3 rounded-2xl px-4 py-3"
                style={{ background: 'var(--surface-2)' }}>
                {d.health ? <HealthRing score={d.health.score} /> : <span className="text-2xl">⌚</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold" style={{ color: 'var(--ink)' }}>{d.name}</p>
                  <BatteryBar level={d.battery_level} />
                  {d.health && (
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>{d.health.label}</p>
                  )}
                </div>
                <span className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold capitalize"
                  style={{
                    background: d.status === 'active' ? 'var(--accent-bg)' : 'var(--surface-2)',
                    color: d.status === 'active' ? 'var(--accent-txt)' : 'var(--ink-muted)',
                  }}>
                  {d.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* GPS coordinates — interactive copy */}
      <section className="card mt-5 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>
            📍 Last known positions
          </h2>
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Click coordinates to copy or open in Maps</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(data?.devices ?? []).map((d) => {
            const hasGPS = d.last_latitude !== null && d.last_longitude !== null;
            const coordStr = hasGPS ? `${d.last_latitude!.toFixed(6)}, ${d.last_longitude!.toFixed(6)}` : '';
            const mapsUrl  = hasGPS ? `https://www.google.com/maps?q=${d.last_latitude},${d.last_longitude}` : '';
            return (
              <div key={d.id} className="rounded-2xl p-4"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="flex items-center gap-2">
                  <span className="text-lg">⌚</span>
                  <p className="font-semibold truncate" style={{ color: 'var(--ink)' }}>{d.name}</p>
                </div>
                {hasGPS ? (
                  <>
                    <p className="mt-2 font-mono text-xs" style={{ color: 'var(--ink-muted)' }}>{coordStr}</p>
                    <div className="mt-2 flex gap-2">
                      <CopyButton text={coordStr} />
                      <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
                        className="rounded-lg px-2 py-0.5 text-xs font-semibold transition-all"
                        style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>
                        🗺 Maps
                      </a>
                    </div>
                    {d.last_seen && (
                      <p className="mt-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                        Last seen {new Date(d.last_seen).toLocaleString()}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="mt-2 text-xs" style={{ color: 'var(--ink-muted)' }}>No GPS data yet</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </DashboardShell>
  );
}
