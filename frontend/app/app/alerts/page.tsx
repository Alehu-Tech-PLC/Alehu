'use client';

import { useCallback, useEffect, useState } from 'react';
import { DashboardShell } from '@/components/DashboardShell';
import { api } from '@/lib/api';

type AlertItem = {
  id: number; alert_type: string; severity: string; message: string;
  acknowledged: boolean; device_id: number | null; created_at: string;
};

const SENSOR_ICONS: Record<string, string> = {
  fall: '⬇️', geofence: '📍', sos: '🆘', battery: '🔋', acoustic: '🎙️', impact: '💥',
};

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, { bg: string; color: string }> = {
    critical: { bg: 'var(--danger)',    color: '#fff' },
    warning:  { bg: 'var(--warn-bg)',   color: 'var(--warn)' },
    info:     { bg: 'var(--surface-2)', color: 'var(--ink-muted)' },
  };
  const s = map[severity] ?? map.info;
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-bold uppercase"
      style={{ background: s.bg, color: s.color }}>
      {severity}
    </span>
  );
}

export default function AlertsPage() {
  const [alerts, setAlerts]       = useState<AlertItem[]>([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState('');
  const [filter, setFilter]       = useState<'all' | 'open' | 'critical' | 'sos'>('open');
  const [search, setSearch]       = useState('');
  const [selected, setSelected]   = useState<Set<number>>(new Set());
  const [ackingId, setAckingId]   = useState<number | null>(null);
  const [bulking, setBulking]     = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    const qMap: Record<string, string> = {
      all: '', open: '?acknowledged=false',
      critical: '?acknowledged=false', sos: '?acknowledged=false',
    };
    api<{ alerts: AlertItem[] }>(`/alerts?per_page=100${qMap[filter] ? '&' + qMap[filter].slice(1) : ''}`)
      .then((r) => {
        let items = r.data.alerts ?? [];
        if (filter === 'critical') items = items.filter((a) => a.severity === 'critical');
        if (filter === 'sos')      items = items.filter((a) => a.alert_type === 'sos');
        setAlerts(items);
        setSelected(new Set());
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

  // Group by severity for the overview
  const counts = {
    critical: alerts.filter((a) => a.severity === 'critical' && !a.acknowledged).length,
    warning:  alerts.filter((a) => a.severity === 'warning'  && !a.acknowledged).length,
    info:     alerts.filter((a) => a.severity === 'info'      && !a.acknowledged).length,
  };

  async function acknowledge(id: number) {
    setAckingId(id); setError(''); setSuccess('');
    try {
      await api(`/alerts/${id}/acknowledge`, { method: 'POST' });
      setSuccess('Alert acknowledged.'); load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setAckingId(null); }
  }

  async function bulkAcknowledge() {
    if (!selected.size) return;
    setBulking(true); setError(''); setSuccess('');
    try {
      await Promise.all([...selected].map((id) => api(`/alerts/${id}/acknowledge`, { method: 'POST' })));
      setSuccess(`${selected.size} alert${selected.size > 1 ? 's' : ''} acknowledged.`);
      load();
    } catch { setError('Bulk acknowledge failed.'); }
    finally { setBulking(false); }
  }

  function toggleSelect(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function selectAll() {
    const openIds = filtered.filter((a) => !a.acknowledged).map((a) => a.id);
    setSelected(new Set(openIds));
  }

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>Alerts</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            {filtered.length} alert{filtered.length !== 1 ? 's' : ''} in this view
          </p>
        </div>
        <div className="flex gap-2">
          {selected.size > 0 && (
            <button onClick={bulkAcknowledge} disabled={bulking}
              className="btn px-4 py-2 text-sm disabled:opacity-50">
              {bulking ? '…' : `✓ Acknowledge ${selected.size} selected`}
            </button>
          )}
          <button onClick={load} className="btn-ghost px-4 py-2 text-sm">↻ Refresh</button>
        </div>
      </div>

      {error   && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>{error}</div>}
      {success && <div className="mt-3 rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--accent-bg)', color: 'var(--accent-txt)' }}>✓ {success}</div>}

      {/* Severity overview tiles */}
      <div className="mt-5 grid gap-3 grid-cols-3">
        {[
          { label: 'Critical open', value: counts.critical, color: 'var(--danger)',    bg: 'var(--danger-bg)', icon: '🚨' },
          { label: 'Warnings open', value: counts.warning,  color: 'var(--warn)',      bg: 'var(--warn-bg)',   icon: '⚠️' },
          { label: 'Info open',     value: counts.info,     color: 'var(--ink-muted)', bg: 'var(--surface-2)', icon: 'ℹ️' },
        ].map(({ label, value, color, bg, icon }) => (
          <div key={label} className="rounded-2xl px-4 py-3 text-center"
            style={{ background: bg, border: `1px solid ${value > 0 ? color : 'var(--border)'}` }}>
            <p className="text-xl">{icon}</p>
            <p className="mt-1 font-display text-2xl font-bold" style={{ color }}>{value}</p>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{label}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] max-w-sm flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: 'var(--ink-muted)' }}>🔍</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alerts…" className="input pl-9" />
        </div>
        <div className="flex gap-1.5">
          {(['open', 'critical', 'sos', 'all'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition-all ${filter === f ? 'btn' : 'btn-ghost'}`}>
              {f === 'critical' ? '🚨' : f === 'sos' ? '🆘' : f === 'open' ? '🔔' : '📋'} {f}
            </button>
          ))}
        </div>
        {filtered.some((a) => !a.acknowledged) && (
          <button onClick={selectAll} className="btn-ghost px-3 py-1.5 text-xs">Select all open</button>
        )}
      </div>

      {/* Alert list */}
      <div className="mt-4 space-y-2">
        {loading && <p className="py-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>Loading…</p>}
        {!loading && !filtered.length && (
          <div className="card p-10 text-center">
            <p className="text-3xl">✅</p>
            <p className="mt-3 font-display text-xl" style={{ color: 'var(--ink)' }}>All clear</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>No alerts in this category.</p>
          </div>
        )}
        {filtered.map((a) => {
          const isSelected = selected.has(a.id);
          return (
            <div key={a.id}
              className="flex items-start gap-3 rounded-2xl px-5 py-4 transition-all cursor-pointer"
              style={{
                background: isSelected ? 'var(--accent-bg)' : a.severity === 'critical' ? 'var(--danger-bg)' : a.severity === 'warning' ? 'var(--warn-bg)' : 'var(--surface)',
                border: `1px solid ${isSelected ? 'var(--accent)' : a.severity === 'critical' ? 'rgba(192,40,56,0.25)' : 'var(--border)'}`,
              }}
              onClick={() => !a.acknowledged && toggleSelect(a.id)}>

              {/* Checkbox */}
              {!a.acknowledged && (
                <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded"
                  style={{ background: isSelected ? 'var(--accent)' : 'var(--border)' }}>
                  {isSelected && <span className="text-xs text-white font-bold">✓</span>}
                </div>
              )}

              <span className="mt-0.5 text-xl shrink-0">
                {SENSOR_ICONS[a.alert_type] ?? (a.severity === 'critical' ? '🚨' : '⚠️')}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={a.severity} />
                  <span className="rounded-full px-2 py-0.5 text-xs font-semibold capitalize"
                    style={{ background: 'var(--surface-2)', color: 'var(--ink-muted)' }}>
                    {a.alert_type}
                  </span>
                  {a.device_id && (
                    <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Device #{a.device_id}</span>
                  )}
                  {a.acknowledged && <span className="ml-auto badge text-xs">✓ Acknowledged</span>}
                </div>
                <p className="mt-1.5 text-sm font-medium" style={{ color: 'var(--ink)' }}>{a.message}</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {new Date(a.created_at).toLocaleString()}
                </p>
              </div>

              {!a.acknowledged && (
                <button onClick={(e) => { e.stopPropagation(); acknowledge(a.id); }}
                  disabled={ackingId === a.id}
                  className="btn shrink-0 px-4 py-2 text-xs disabled:opacity-50">
                  {ackingId === a.id ? '…' : 'Acknowledge'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </DashboardShell>
  );
}
