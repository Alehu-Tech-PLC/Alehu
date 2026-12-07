'use client';

type Props = { latitude: number | null | undefined; longitude: number | null | undefined; label: string; className?: string };

export function LocationMap({ latitude, longitude, label, className = '' }: Props) {
  if (latitude == null || longitude == null) return <div className={`grid min-h-56 place-items-center rounded-2xl border p-6 text-center text-sm ${className}`} style={{ borderColor: 'var(--border)', background: 'var(--surface-2)', color: 'var(--ink-muted)' }}>No GPS location has been received from this watch yet.</div>;
  const delta = 0.008;
  const bbox = `${longitude - delta}%2C${latitude - delta}%2C${longitude + delta}%2C${latitude + delta}`;
  const source = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;
  const openMap = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
  return <div className={`overflow-hidden rounded-2xl border ${className}`} style={{ borderColor: 'var(--border)' }}><iframe title={`${label} location map`} src={source} className="h-64 w-full border-0" loading="lazy" referrerPolicy="no-referrer" /><div className="flex items-center justify-between gap-3 px-3 py-2 text-xs" style={{ background: 'var(--surface)', color: 'var(--ink-muted)' }}><span className="truncate">{label} · {latitude.toFixed(5)}, {longitude.toFixed(5)}</span><a className="shrink-0 font-semibold" style={{ color: 'var(--accent)' }} href={openMap} target="_blank" rel="noreferrer">Open map</a></div></div>;
}
