'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { api } from '@/lib/api';
import { apiBase } from '@/lib/site';

const nav = [
  { href: '/admin',           label: '⬡ Overview' },
  { href: '/admin/users',     label: '👥 Users' },
  { href: '/admin/devices',   label: '⌚ Devices' },
  { href: '/admin/customers', label: '🏫 Customers' },
  { href: '/admin/alerts',    label: '🔔 Alerts' },
];

type AlertRow  = { id: number; alert_type: string; severity: string; message: string; acknowledged: boolean; created_at: string };
type DeviceRow = { id: number; name: string; serial_number: string; status: string; battery_level: number | null };
type AdminSummary = {
  counts: { total_users: number; active_users: number; total_devices: number; online_devices: number; total_customers: number; open_alerts: number; critical_alerts: number; total_alerts: number };
  role_distribution: Record<string, number>;
  recent_alerts: AlertRow[];
  low_battery_devices: DeviceRow[];
  recent_devices: DeviceRow[];
};

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('alehu_access_token');
}

function PulseRing({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <span className="relative flex h-3 w-3">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
        style={{ background: 'var(--danger)' }} />
      <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: 'var(--danger)' }} />
    </span>
  );
}

function StatCard({ label, value, icon, trend, hot }: { label: string; value: number | string; icon: string; trend?: string; hot?: boolean }) {
  return (
    <article className="relative overflow-hidden rounded-3xl p-5 transition-all hover:-translate-y-0.5"
      style={{
        background: hot ? 'var(--danger-bg)' : 'var(--surface)',
        border: `1px solid ${hot ? 'rgba(192,40,56,0.30)' : 'var(--border)'}`,
        boxShadow: '0 2px 16px var(--shadow)',
      }}>
      {/* Decorative circle */}
      <div className="pointer-events-none absolute -right-4 -top-4 h-20 w-20 rounded-full opacity-5"
        style={{ background: hot ? 'var(--danger)' : 'var(--accent)' }} />
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>{label}</p>
        <span className="text-xl">{icon}</span>
      </div>
      <p className="mt-2 font-display text-4xl font-bold"
        style={{ color: hot ? 'var(--danger)' : 'var(--ink)' }}>
        {value}
      </p>
      {trend && <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>{trend}</p>}
    </article>
  );
}

export default function AdminDashboard() {
  const [data, setData]   = useState<AdminSummary | null>(null);
  const [error, setError] = useState('');
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const load = useCallback(() => {
    api<AdminSummary>('/dashboard/admin/summary')
      .then((r) => { setData(r.data); setLastRefresh(new Date()); })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    // Auto-refresh every 30s
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [load]);

  const c = data?.counts;
  const hasCritical = (c?.critical_alerts ?? 0) > 0;

  return (
    <RoleDashboardShell requiredRole="admin" portalLabel="Admin portal" nav={nav} loginPath="/admin/login">

      {/* ── Page header ── */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--ink)' }}>System overview</h1>
            {hasCritical && <PulseRing active />}
          </div>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            Last refreshed {lastRefresh.toLocaleTimeString()} · Auto-refreshes every 30 s
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="btn-ghost px-4 py-2 text-sm">↻ Refresh</button>
          <Link href="/admin/alerts" className="btn px-4 py-2 text-sm">View all alerts</Link>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl px-4 py-3 text-sm"
          style={{ background: 'var(--danger-bg)', color: 'var(--danger)', border: '1px solid rgba(192,40,56,0.20)' }}>
          ⚠️ {error}
        </div>
      )}

      {/* ── Critical escalation banner ── */}
      {hasCritical && (
        <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl px-5 py-4"
          style={{ background: 'var(--danger)', color: '#fff' }}>
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚨</span>
            <div>
              <p className="font-bold">{c?.critical_alerts} critical alert{c?.critical_alerts !== 1 ? 's' : ''} require immediate attention</p>
              <p className="text-sm opacity-80">Police officer portal has been notified</p>
            </div>
          </div>
          <Link href="/admin/alerts" className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold"
            style={{ color: 'var(--danger)' }}>
            Respond now →
          </Link>
        </div>
      )}

      {/* ── Primary stat tiles ── */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total users"    value={c?.total_users    ?? '—'} icon="👥" trend={`${c?.active_users ?? 0} active`} />
        <StatCard label="Total devices"  value={c?.total_devices  ?? '—'} icon="⌚" trend={`${c?.online_devices ?? 0} online`} />
        <StatCard label="Guardian orgs"  value={c?.total_customers ?? '—'} icon="🏫" />
        <StatCard label="Critical alerts" value={c?.critical_alerts ?? '—'} icon="🚨" hot={(c?.critical_alerts ?? 0) > 0} trend="Unacknowledged" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open alerts"   value={c?.open_alerts    ?? '—'} icon="🔔" />
        <StatCard label="Total alerts"  value={c?.total_alerts   ?? '—'} icon="📊" />
        <StatCard label="Online devices" value={c?.online_devices ?? '—'} icon="🟢" trend="Active right now" />
        <StatCard label="Active users"  value={c?.active_users   ?? '—'} icon="✅" />
      </div>

      {/* ── Role distribution ── */}
      {data?.role_distribution && (
        <section className="card mt-5 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>Role distribution</h2>
            <Link href="/admin/users" className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>Manage users →</Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(data.role_distribution).map(([role, count]) => (
              <div key={role} className="rounded-2xl p-4 text-center"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <p className="font-display text-3xl font-bold" style={{ color: 'var(--accent)' }}>{count}</p>
                <p className="mt-1 text-xs font-semibold capitalize" style={{ color: 'var(--ink-muted)' }}>
                  {role.replace('_', ' ')}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        {/* ── Recent alerts feed ── */}
        <section className="card col-span-2 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink)' }}>Live alert feed</h2>
            <Link href="/admin/alerts" className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>View all →</Link>
          </div>
          <div className="mt-4 space-y-2">
            {(data?.recent_alerts ?? []).map((a) => (
              <div key={a.id} className="flex items-start gap-3 rounded-2xl px-4 py-3"
                style={{
                  background: a.severity === 'critical' ? 'var(--danger-bg)' : a.severity === 'warning' ? 'var(--warn-bg)' : 'var(--surface-2)',
                  border: `1px solid ${a.severity === 'critical' ? 'rgba(192,40,56,0.20)' : 'var(--border)'}`,
                }}>
                <span className="mt-0.5 text-lg shrink-0">
                  {a.severity === 'critical' ? '🚨' : a.severity === 'warning' ? '⚠️' : 'ℹ️'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide"
                      style={{ color: a.severity === 'critical' ? 'var(--danger)' : a.severity === 'warning' ? 'var(--warn)' : 'var(--ink-muted)' }}>
                      {a.severity}
                    </span>
                    <span className="text-xs uppercase" style={{ color: 'var(--ink-muted)' }}>{a.alert_type}</span>
                    {a.acknowledged && <span className="ml-auto text-xs" style={{ color: 'var(--ink-muted)' }}>✓</span>}
                  </div>
                  <p className="mt-0.5 truncate text-sm" style={{ color: 'var(--ink)' }}>{a.message}</p>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>{new Date(a.created_at).toLocaleString()}</p>
                </div>
              </div>
            ))}
            {!data?.recent_alerts?.length && (
              <p className="py-6 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>No alerts yet.</p>
            )}
          </div>
        </section>

        {/* ── Right column ── */}
        <div className="flex flex-col gap-5">
          {/* Low battery */}
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold" style={{ color: 'var(--ink)' }}>🔋 Low battery</h2>
              <Link href="/admin/devices" className="text-xs" style={{ color: 'var(--accent)' }}>All devices →</Link>
            </div>
            {!data?.low_battery_devices?.length ? (
              <p className="mt-3 text-sm" style={{ color: 'var(--ink-muted)' }}>All devices charged.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.low_battery_devices.map((d) => (
                  <li key={d.id} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm"
                    style={{ background: 'var(--danger-bg)' }}>
                    <span style={{ color: 'var(--ink)' }}>⌚ {d.name}</span>
                    <span className="font-bold" style={{ color: 'var(--danger)' }}>{d.battery_level}%</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Quick actions */}
          <section className="card p-5">
            <h2 className="font-semibold" style={{ color: 'var(--ink)' }}>Quick actions</h2>
            <div className="mt-3 grid gap-2">
              {[
                { href: '/admin/users',     icon: '👤', label: 'Add user' },
                { href: '/admin/devices',   icon: '⌚', label: 'Register device' },
                { href: '/admin/customers', icon: '🏫', label: 'Add customer' },
                { href: '/admin/alerts',    icon: '🔔', label: 'Review alerts' },
              ].map(({ href, icon, label }) => (
                <Link key={href} href={href}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all hover:translate-x-1"
                  style={{ background: 'var(--surface-2)', color: 'var(--ink)' }}>
                  <span>{icon}</span>
                  <span>{label}</span>
                  <span className="ml-auto" style={{ color: 'var(--accent)' }}>→</span>
                </Link>
              ))}
            </div>
          </section>

          {/* Recently seen devices */}
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold" style={{ color: 'var(--ink)' }}>⌚ Recently seen</h2>
              <Link href="/admin/devices" className="text-xs" style={{ color: 'var(--accent)' }}>All →</Link>
            </div>
            <ul className="mt-3 space-y-2">
              {(data?.recent_devices ?? []).map((d) => (
                <li key={d.id} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm"
                  style={{ background: 'var(--surface-2)' }}>
                  <span className="truncate" style={{ color: 'var(--ink)' }}>{d.name}</span>
                  <span className="ml-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold"
                    style={{
                      background: d.status === 'active' ? 'var(--accent-bg)' : 'var(--surface-2)',
                      color: d.status === 'active' ? 'var(--accent-txt)' : 'var(--ink-muted)',
                    }}>
                    {d.status}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
