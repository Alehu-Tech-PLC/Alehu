'use client';

import { useEffect, useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { api } from '@/lib/api';

const nav = [
  { href: '/parent',        label: 'My Children' },
  { href: '/parent/alerts', label: 'My Alerts' },
];

type AlertItem = { id: number; alert_type: string; severity: string; message: string; acknowledged: boolean; device_id: number | null; created_at: string };
type ParentSummary = { recent_alerts: AlertItem[] };

export default function ParentAlertsPage() {
  const [alerts, setAlerts]     = useState<AlertItem[]>([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [success, setSuccess]   = useState('');
  const [actionId, setActionId] = useState<number | null>(null);
  const [filter, setFilter]     = useState<'all' | 'open' | 'acknowledged'>('all');

  function load() {
    setLoading(true);
    // Use parent dashboard endpoint which is scoped to their own devices
    api<ParentSummary>('/dashboard/parent/summary')
      .then((r) => setAlerts(r.data.recent_alerts ?? []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, []);

  const filtered = alerts.filter((a) => {
    if (filter === 'open')         return !a.acknowledged;
    if (filter === 'acknowledged') return a.acknowledged;
    return true;
  });

  async function acknowledge(id: number) {
    setActionId(id); setError(''); setSuccess('');
    try {
      await api(`/alerts/${id}/acknowledge`, { method: 'POST' });
      setSuccess('Alert acknowledged.'); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setActionId(null); }
  }

  const icon = (s: string) => s === 'critical' ? '🚨' : s === 'warning' ? '⚠️' : 'ℹ️';

  return (
    <RoleDashboardShell requiredRole="parent" portalLabel="Parent portal" nav={nav} loginPath="/parent/login">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>My Alerts</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>Alerts from your children's wearables.</p>
        </div>
        <div className="flex gap-2">
          {(['all', 'open', 'acknowledged'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-all ${filter === f ? 'btn' : 'btn-ghost'}`}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {error   && <p className="mt-3 rounded-2xl px-4 py-2 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</p>}
      {success && <p className="mt-3 rounded-2xl px-4 py-2 text-sm" style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>{success}</p>}

      {loading && <p className="mt-6 text-sm" style={{ color: 'var(--ink-muted)' }}>Loading…</p>}

      {!loading && !filtered.length && (
        <div className="card mt-6 p-10 text-center">
          <p className="text-4xl">✅</p>
          <p className="mt-3 font-display text-xl" style={{ color: 'var(--ink)' }}>All clear</p>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>No alerts in this category.</p>
        </div>
      )}

      <div className="mt-5 space-y-3">
        {filtered.map((a) => (
          <article key={a.id} className="card flex items-start justify-between gap-4 p-5"
            style={a.severity === 'critical' && !a.acknowledged
              ? { borderColor: 'rgba(192,40,56,0.30)', background: 'var(--danger-bg)' } : {}}>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 text-xl">{icon(a.severity)}</span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full px-2.5 py-0.5 text-xs font-bold capitalize"
                    style={{
                      background: a.severity === 'critical' ? 'var(--danger-bg)' : a.severity === 'warning' ? 'var(--warn-bg)' : 'var(--surface-2)',
                      color: a.severity === 'critical' ? 'var(--danger)' : a.severity === 'warning' ? 'var(--warn)' : 'var(--ink-muted)',
                    }}>
                    {a.severity}
                  </span>
                  <span className="text-xs font-semibold uppercase" style={{ color: 'var(--ink-muted)' }}>{a.alert_type}</span>
                </div>
                <p className="mt-1 text-sm font-medium" style={{ color: 'var(--ink)' }}>{a.message}</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {new Date(a.created_at).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {a.acknowledged ? (
                <span className="badge text-xs">✓ Acknowledged</span>
              ) : (
                <button onClick={() => acknowledge(a.id)} disabled={actionId === a.id}
                  className="btn px-4 py-2 text-xs disabled:opacity-40">
                  {actionId === a.id ? '…' : 'Acknowledge'}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </RoleDashboardShell>
  );
}
