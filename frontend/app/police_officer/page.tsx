'use client';

import { useEffect, useState, useCallback } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { api } from '@/lib/api';
import { apiBase } from '@/lib/site';

const nav = [
  { href: '/police_officer',        label: '⬡ Command Center' },
  { href: '/police_officer/alerts', label: '🔔 All Incidents' },
];

type AlertRow = {
  id: number; alert_type: string; severity: string; message: string;
  acknowledged: boolean; device_id: number | null; created_at: string;
};
type Escalation = {
  device_id: number; device_name: string; serial_number: string;
  last_latitude: number | null; last_longitude: number | null;
  sensor_types: string[]; sensor_count: number; alert_count: number;
  threat_level: 'HIGH' | 'CRITICAL'; alerts: AlertRow[]; latest_alert: string;
};
type PoliceSummary = {
  counts: { total_open_alerts: number; critical_unacknowledged: number; active_sos: number; incident_devices: number; escalations: number };
  escalations: Escalation[];
  critical_alerts: AlertRow[];
  sos_alerts: AlertRow[];
  all_open_alerts: AlertRow[];
  incident_devices: { id: number; name: string; last_latitude: number | null; last_longitude: number | null; status: string }[];
};

const SENSOR_META: Record<string, { icon: string; label: string; color: string }> = {
  fall:      { icon: '⬇️', label: 'Fall detected',      color: '#E8637A' },
  geofence:  { icon: '📍', label: 'Geofence breach',    color: '#D4943A' },
  sos:       { icon: '🆘', label: 'Silent SOS',         color: '#C02838' },
  battery:   { icon: '🔋', label: 'Low battery',        color: '#D4943A' },
  acoustic:  { icon: '🎙️', label: 'Distress audio',    color: '#C02838' },
  impact:    { icon: '💥', label: 'Impact detected',    color: '#E8637A' },
  distress:  { icon: '😱', label: 'Distress detected',  color: '#C02838' },
};

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('alehu_access_token');
}

function authHeaders() {
  const token = getToken();
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

function TimeAgo({ date }: { date: string }) {
  const diff = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (diff < 60)  return <span>{diff}s ago</span>;
  if (diff < 3600) return <span>{Math.floor(diff / 60)}m ago</span>;
  return <span>{Math.floor(diff / 3600)}h ago</span>;
}

function PulseDot({ color = 'var(--danger)' }: { color?: string }) {
  return (
    <span className="relative flex h-3 w-3 shrink-0">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
        style={{ background: color }} />
      <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: color }} />
    </span>
  );
}

export default function PoliceCommandCenter() {
  const [data, setData]           = useState<PoliceSummary | null>(null);
  const [error, setError]         = useState('');
  const [actionId, setActionId]   = useState<number | null>(null);
  const [closingDeviceId, setClosingDeviceId] = useState<number | null>(null);
  const [lastRefresh, setLastRefresh]         = useState(new Date());
  const [selectedEsc, setSelectedEsc]         = useState<Escalation | null>(null);
  const [window_, setWindow_]     = useState(5);
  const [alertTab, setAlertTab]   = useState<'escalations' | 'critical' | 'sos' | 'all'>('escalations');

  const load = useCallback(() => {
    api<PoliceSummary>(`/dashboard/police/summary?window=${window_}`)
      .then((r) => { setData(r.data); setLastRefresh(new Date()); })
      .catch((e) => setError(e.message));
  }, [window_]);

  useEffect(() => {
    load();
    // Auto-refresh every 15 seconds for near real-time
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  async function acknowledge(id: number) {
    setActionId(id);
    try {
      await fetch(`${apiBase}/dashboard/police/acknowledge/${id}`, { method: 'POST', headers: authHeaders() });
      load();
    } catch { setError('Failed to acknowledge'); }
    finally { setActionId(null); }
  }

  async function closeIncident(deviceId: number) {
    setClosingDeviceId(deviceId);
    try {
      await fetch(`${apiBase}/dashboard/police/acknowledge-all-device/${deviceId}`, { method: 'POST', headers: authHeaders() });
      setSelectedEsc(null); load();
    } catch { setError('Failed to close incident'); }
    finally { setClosingDeviceId(null); }
  }

  const c = data?.counts;
  const hasEscalations = (c?.escalations ?? 0) > 0;

  // What to show in the feed
  const feedAlerts = alertTab === 'escalations'
    ? (data?.escalations?.flatMap((e) => e.alerts) ?? [])
    : alertTab === 'critical' ? (data?.critical_alerts ?? [])
    : alertTab === 'sos'      ? (data?.sos_alerts ?? [])
    : (data?.all_open_alerts ?? []);

  return (
    <RoleDashboardShell requiredRole="police_officer" portalLabel="Officer portal" nav={nav} loginPath="/police_officer/login">

      {/* ══════════════════════════════════════════
          HEADER
      ══════════════════════════════════════════ */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>
              Command Center
            </h1>
            {hasEscalations && <PulseDot />}
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            Last updated {lastRefresh.toLocaleTimeString()} · Auto-refresh every 15 s
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Window:</span>
          <select value={window_} onChange={(e) => setWindow_(Number(e.target.value))}
            className="input py-1.5 text-xs w-20">
            {[2, 5, 10, 15, 30].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
          <button onClick={load} className="btn-ghost px-4 py-2 text-sm">↻</button>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-2xl px-4 py-3 text-sm"
          style={{ background: 'var(--danger-bg)', color: 'var(--danger)', border: '1px solid rgba(192,40,56,0.20)' }}>
          ⚠️ {error}
        </div>
      )}

      {/* ══════════════════════════════════════════
          STAT TILES
      ══════════════════════════════════════════ */}
      <div className="mt-6 grid gap-3 grid-cols-2 xl:grid-cols-5">
        {[
          { label: 'Open alerts',    value: c?.total_open_alerts        ?? '—', icon: '🔔', hot: false },
          { label: 'Critical',       value: c?.critical_unacknowledged  ?? '—', icon: '🚨', hot: true },
          { label: 'Active SOS',     value: c?.active_sos               ?? '—', icon: '🆘', hot: true },
          { label: 'Areas affected', value: c?.incident_devices         ?? '—', icon: '📍', hot: false },
          { label: 'Escalations 🔥', value: c?.escalations              ?? '—', icon: '⚡', hot: true },
        ].map(({ label, value, icon, hot }) => (
          <article key={label} className="relative overflow-hidden rounded-3xl p-5 transition-all hover:-translate-y-0.5"
            style={{
              background: hot && value !== '—' && value !== 0 ? 'var(--danger)' : 'var(--surface)',
              border: `1px solid ${hot && value !== '—' && value !== 0 ? 'transparent' : 'var(--border)'}`,
              boxShadow: '0 2px 16px var(--shadow)',
            }}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: hot && value !== '—' && value !== 0 ? 'rgba(255,255,255,0.7)' : 'var(--ink-muted)' }}>
                {label}
              </p>
              <span className="text-lg">{icon}</span>
            </div>
            <p className="mt-2 font-display text-4xl font-bold"
              style={{ color: hot && value !== '—' && value !== 0 ? '#fff' : 'var(--ink)' }}>
              {value}
            </p>
          </article>
        ))}
      </div>

      {/* ══════════════════════════════════════════
          MULTI-SENSOR ESCALATION PANEL
      ══════════════════════════════════════════ */}
      {hasEscalations && (
        <section className="mt-6">
          <div className="flex items-center gap-3 mb-3">
            <PulseDot />
            <h2 className="font-display text-xl font-bold" style={{ color: 'var(--danger)' }}>
              Multi-Sensor Escalations — Immediate Response Required
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {(data?.escalations ?? []).map((esc) => (
              <button key={esc.device_id}
                onClick={() => setSelectedEsc(esc)}
                className="text-left rounded-3xl p-5 transition-all hover:scale-[1.02] hover:shadow-lg"
                style={{
                  background: esc.threat_level === 'CRITICAL' ? 'var(--danger)' : 'var(--danger-bg)',
                  border: `2px solid ${esc.threat_level === 'CRITICAL' ? 'transparent' : 'rgba(192,40,56,0.30)'}`,
                }}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-black tracking-widest"
                      style={{
                        background: esc.threat_level === 'CRITICAL' ? 'rgba(0,0,0,0.25)' : 'var(--danger)',
                        color: '#fff',
                      }}>
                      {esc.threat_level}
                    </span>
                    <p className="mt-2 font-bold text-base"
                      style={{ color: esc.threat_level === 'CRITICAL' ? '#fff' : 'var(--ink)' }}>
                      {esc.device_name}
                    </p>
                  </div>
                  <span className="text-2xl">{esc.sensor_count >= 3 ? '🚨' : '⚠️'}</span>
                </div>

                {/* Sensor pills */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {esc.sensor_types.map((s) => {
                    const meta = SENSOR_META[s];
                    return (
                      <span key={s} className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          background: esc.threat_level === 'CRITICAL' ? 'rgba(255,255,255,0.20)' : 'rgba(192,40,56,0.12)',
                          color: esc.threat_level === 'CRITICAL' ? '#fff' : 'var(--danger)',
                        }}>
                        {meta?.icon ?? '⚡'} {s}
                      </span>
                    );
                  })}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <p className="text-xs"
                    style={{ color: esc.threat_level === 'CRITICAL' ? 'rgba(255,255,255,0.65)' : 'var(--ink-muted)' }}>
                    {esc.sensor_count} sensors · {esc.alert_count} alerts
                    {esc.last_latitude ? ` · 📍 ${esc.last_latitude.toFixed(3)}` : ''}
                  </p>
                  <span className="text-xs font-semibold"
                    style={{ color: esc.threat_level === 'CRITICAL' ? 'rgba(255,255,255,0.80)' : 'var(--danger)' }}>
                    View →
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ══════════════════════════════════════════
          INCIDENT DETAIL PANEL (slide-in feel)
      ══════════════════════════════════════════ */}
      {selectedEsc && (
        <section className="mt-6 rounded-3xl p-6"
          style={{ background: 'var(--surface)', border: '2px solid var(--danger)', boxShadow: '0 8px 40px var(--shadow)' }}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <PulseDot />
                <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--ink)' }}>
                  Incident: {selectedEsc.device_name}
                </h2>
                <span className="rounded-full px-3 py-0.5 text-xs font-black text-white"
                  style={{ background: 'var(--danger)' }}>
                  {selectedEsc.threat_level}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs" style={{ color: 'var(--ink-muted)' }}>{selectedEsc.serial_number}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setSelectedEsc(null)} className="btn-ghost px-4 py-2 text-sm">✕ Close panel</button>
              <button onClick={() => closeIncident(selectedEsc.device_id)} disabled={closingDeviceId === selectedEsc.device_id}
                className="btn px-5 py-2 text-sm disabled:opacity-50">
                {closingDeviceId === selectedEsc.device_id ? '…' : '✓ Close incident'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {/* Sensors fired */}
            <div className="rounded-2xl p-4" style={{ background: 'var(--surface-2)' }}>
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>
                Sensors triggered
              </p>
              <div className="mt-3 space-y-2">
                {selectedEsc.sensor_types.map((s) => {
                  const meta = SENSOR_META[s];
                  return (
                    <div key={s} className="flex items-center gap-2 rounded-xl px-3 py-2.5"
                      style={{ background: 'var(--danger-bg)', border: '1px solid rgba(192,40,56,0.20)' }}>
                      <span className="text-xl">{meta?.icon ?? '⚡'}</span>
                      <div>
                        <p className="text-sm font-semibold capitalize" style={{ color: 'var(--danger)' }}>{s}</p>
                        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{meta?.label ?? 'Sensor alert'}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* GPS + map link */}
            <div className="rounded-2xl p-4" style={{ background: 'var(--surface-2)' }}>
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>Last known location</p>
              {selectedEsc.last_latitude && selectedEsc.last_longitude ? (
                <div className="mt-3">
                  <p className="font-mono text-lg font-bold" style={{ color: 'var(--ink)' }}>
                    {selectedEsc.last_latitude.toFixed(6)}
                  </p>
                  <p className="font-mono text-lg font-bold" style={{ color: 'var(--ink)' }}>
                    {selectedEsc.last_longitude.toFixed(6)}
                  </p>
                  <a
                    href={`https://www.google.com/maps?q=${selectedEsc.last_latitude},${selectedEsc.last_longitude}`}
                    target="_blank" rel="noopener noreferrer"
                    className="btn mt-3 inline-flex w-full justify-center py-2.5 text-sm">
                    📍 Open in Google Maps
                  </a>
                </div>
              ) : (
                <p className="mt-3 text-sm" style={{ color: 'var(--ink-muted)' }}>No GPS data available.</p>
              )}
            </div>

            {/* Timeline */}
            <div className="rounded-2xl p-4" style={{ background: 'var(--surface-2)' }}>
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>Alert timeline</p>
              <div className="mt-3 space-y-2 max-h-48 overflow-y-auto">
                {selectedEsc.alerts.map((a, i) => (
                  <div key={a.id} className="flex gap-3 text-sm">
                    <div className="flex flex-col items-center">
                      <div className="h-3 w-3 rounded-full shrink-0 mt-1"
                        style={{ background: i === 0 ? 'var(--danger)' : 'var(--border)' }} />
                      {i < selectedEsc.alerts.length - 1 && (
                        <div className="mt-1 flex-1 w-px" style={{ background: 'var(--border)' }} />
                      )}
                    </div>
                    <div className="pb-2">
                      <p className="font-semibold capitalize" style={{ color: 'var(--ink)' }}>
                        {SENSOR_META[a.alert_type]?.icon ?? '⚡'} {a.alert_type}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        <TimeAgo date={a.created_at} />
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ══════════════════════════════════════════
          ALERT FEED
      ══════════════════════════════════════════ */}
      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>Incident feed</h2>
          <div className="flex gap-1.5">
            {([
              { key: 'escalations', label: '⚡ Escalations', count: c?.escalations },
              { key: 'critical',    label: '🚨 Critical',    count: c?.critical_unacknowledged },
              { key: 'sos',         label: '🆘 SOS',         count: c?.active_sos },
              { key: 'all',         label: '📋 All open',    count: c?.total_open_alerts },
            ] as const).map(({ key, label, count }) => (
              <button key={key} onClick={() => setAlertTab(key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${alertTab === key ? 'btn' : 'btn-ghost'}`}>
                {label} {count !== undefined && count > 0 ? <span className="ml-1 opacity-70">({count})</span> : ''}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {feedAlerts.length === 0 && (
            <div className="card p-10 text-center">
              <p className="text-3xl">✅</p>
              <p className="mt-3 font-display text-lg" style={{ color: 'var(--ink)' }}>All clear</p>
              <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>No incidents in this category.</p>
            </div>
          )}
          {feedAlerts.map((a) => (
            <div key={a.id} className="flex items-start justify-between gap-4 rounded-2xl px-5 py-4 transition-all hover:-translate-x-0.5"
              style={{
                background: a.severity === 'critical' ? 'var(--danger-bg)' : a.severity === 'warning' ? 'var(--warn-bg)' : 'var(--surface)',
                border: `1px solid ${a.severity === 'critical' ? 'rgba(192,40,56,0.25)' : a.severity === 'warning' ? 'rgba(201,124,32,0.20)' : 'var(--border)'}`,
              }}>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 text-xl shrink-0">
                  {SENSOR_META[a.alert_type]?.icon ?? (a.severity === 'critical' ? '🚨' : '⚠️')}
                </span>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-bold uppercase"
                      style={{
                        background: a.severity === 'critical' ? 'var(--danger)' : a.severity === 'warning' ? 'var(--warn)' : 'var(--surface-2)',
                        color: a.severity === 'critical' || a.severity === 'warning' ? '#fff' : 'var(--ink-muted)',
                      }}>
                      {a.severity}
                    </span>
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
                      style={{ background: 'var(--surface-2)', color: 'var(--ink-muted)' }}>
                      {a.alert_type}
                    </span>
                    {a.device_id && (
                      <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        Device #{a.device_id}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-medium" style={{ color: 'var(--ink)' }}>{a.message}</p>
                  <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                    <TimeAgo date={a.created_at} /> · {new Date(a.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {a.acknowledged ? (
                  <span className="badge text-xs">✓ Closed</span>
                ) : (
                  <button onClick={() => acknowledge(a.id)} disabled={actionId === a.id}
                    className="btn px-4 py-2 text-xs disabled:opacity-50">
                    {actionId === a.id ? '…' : 'Acknowledge'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </RoleDashboardShell>
  );
}
