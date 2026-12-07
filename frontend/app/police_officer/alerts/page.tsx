'use client';

import { useEffect, useState, useCallback } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { api } from '@/lib/api';
import { apiBase } from '@/lib/site';

const nav = [
  { href: '/police_officer',        label: '⬡ Command Center' },
  { href: '/police_officer/alerts', label: '🔔 All Incidents' },
];

type AlertItem = {
  id: number; alert_type: string; severity: string; message: string;
  acknowledged: boolean; device_id: number | null; created_at: string;
};

const SENSOR_ICONS: Record<string, string> = {
  fall: '⬇️', geofence: '📍', sos: '🆘', battery: '🔋', acoustic: '🎙️', impact: '💥',
};

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('alehu_access_token');
}

export default function PoliceAlertsPage() {
  const [alerts, setAlerts]       = useState<AlertItem[]>([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState('');
  const [filter, setFilter]       = useState<'open' | 'critical' | 'sos' | 'all'>('open');
  const [actionId, setActionId]   = useState<number | null>(null);
  const [search, setSearch]       = useState('');

  const load = useCallback(() => {
    setLoading(true);
    const qMap: Record<string, string> = {
      open: '?acknowledged=false', critical: '?acknowledged=false', sos: '?acknowledged=false', all: '',
    };
    api<{ alerts: AlertItem[] }>(`/alerts?per_page=200${qMap[filter] ? '&' + qMap[filter].slice(1) : ''}`)
      .then((r) => {
        let items = r.data.alerts ?? [];
        if (filter === 'critical') items = items.filter((a) => a.severity === 'critical');
        if (filter === 'sos')      items = items.filter((a) => a.alert_type === 'sos');
        setAlerts(items);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const filtered = alerts.filter((a) =>
    !search ||
    a.message.toLowerCase().includes(search.toLowerCase()) ||
    a.alert_type.toLowerCase().includes(search.toLowerCase())
  );

  async function acknowledge(id: number) {
    setActionId(id); setError(''); setSuccess('');
    const token = getToken();
    try {
      await fetch(`${apiBase}/dashboard/police/acknowledge/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      setSuccess('Incident closed.'); load();
    } catch { setError('Failed'); }
    finally { setActionId(null); }
  }

  return (
    <RoleDashboardShell requiredRole="police_officer" portalLabel="Officer portal" nav={nav} loginPath="/police_officer/login">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>All Incidents</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {filtered.length} incident{filtered.length !== 1 ? 's' : ''} in this view
          </p>
        </div>
      </div>

      {error   && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</div>}
      {success && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>✓ {success}</div>}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] max-w-sm flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--ink-muted)' }}>🔍</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search incidents…" className="input pl-9" />
        </div>
        <div className="flex gap-1.5">
          {([
            { key: 'open',     label: '🔔 Open' },
            { key: 'critical', label: '🚨 Critical' },
            { key: 'sos',      label: '🆘 SOS' },
            { key: 'all',      label: '📋 All' },
          ] as const).map(({ key, label }) => (
            <button key={key} onClick={() => setFilter(key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${filter === key ? 'btn' : 'btn-ghost'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-2">
        {loading && <p className="py-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>Loading incidents…</p>}
        {!loading && !filtered.length && (
          <div className="card p-10 text-center">
            <p className="text-3xl">✅</p>
            <p className="mt-3 font-display text-xl" style={{ color: 'var(--ink)' }}>All clear</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>No incidents in this category.</p>
          </div>
        )}
        {filtered.map((a) => (
          <div key={a.id} className="flex items-start justify-between gap-4 rounded-2xl px-5 py-4 transition-all"
            style={{
              background: a.severity === 'critical' ? 'var(--danger-bg)' : a.severity === 'warning' ? 'var(--warn-bg)' : 'var(--surface)',
              border: `1px solid ${a.severity === 'critical' ? 'rgba(192,40,56,0.25)' : 'var(--border)'}`,
            }}>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 text-2xl shrink-0">
                {SENSOR_ICONS[a.alert_type] ?? (a.severity === 'critical' ? '🚨' : '⚠️')}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full px-2.5 py-0.5 text-xs font-bold uppercase"
                    style={{
                      background: a.severity === 'critical' ? 'var(--danger)' : a.severity === 'warning' ? 'var(--warn)' : 'var(--surface-2)',
                      color: ['critical','warning'].includes(a.severity) ? '#fff' : 'var(--ink-muted)',
                    }}>
                    {a.severity}
                  </span>
                  <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
                    style={{ background: 'var(--surface-2)', color: 'var(--ink-muted)' }}>
                    {a.alert_type}
                  </span>
                  {a.device_id && (
                    <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Device #{a.device_id}</span>
                  )}
                </div>
                <p className="mt-1.5 text-sm font-medium" style={{ color: 'var(--ink)' }}>{a.message}</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {new Date(a.created_at).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {a.acknowledged ? (
                <span className="badge text-xs">✓ Closed</span>
              ) : (
                <button onClick={() => acknowledge(a.id)} disabled={actionId === a.id}
                  className="btn px-4 py-2 text-sm disabled:opacity-50">
                  {actionId === a.id ? '…' : 'Close incident'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </RoleDashboardShell>
  );
}
