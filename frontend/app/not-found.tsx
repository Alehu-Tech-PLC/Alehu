import Link from 'next/link';
import { MarketingShell } from '@/components/MarketingShell';

export default function NotFound() {
  return (
    <MarketingShell>
      <section className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
        <div className="relative">
          {/* Decorative ring */}
          <div className="absolute -inset-8 rounded-full opacity-10"
            style={{ background: 'var(--accent)' }} />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full text-5xl"
            style={{ background: 'var(--accent-bg)' }}>
            🔍
          </div>
        </div>
        <h1 className="mt-8 font-display text-6xl font-bold" style={{ color: 'var(--ink)' }}>404</h1>
        <p className="mt-3 font-display text-2xl" style={{ color: 'var(--ink)' }}>
          Page not found
        </p>
        <p className="mt-3 max-w-sm text-base" style={{ color: 'var(--ink-muted)' }}>
          The page you're looking for doesn't exist or has been moved. Let's get you back on track.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn px-6 py-3">Go home</Link>
          <Link href="/login" className="btn-ghost px-6 py-3">Sign in</Link>
        </div>
        <div className="mt-10 grid grid-cols-3 gap-3 text-sm">
          {[
            { href: '/product',      icon: '⌚', label: 'Product' },
            { href: '/how-it-works', icon: '🔄', label: 'How it works' },
            { href: '/contact',      icon: '✉️',  label: 'Contact' },
          ].map(({ href, icon, label }) => (
            <Link key={href} href={href}
              className="rounded-2xl px-4 py-3 text-center transition-all hover:-translate-y-0.5"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink-muted)' }}>
              <span className="text-xl">{icon}</span>
              <p className="mt-1 font-medium">{label}</p>
            </Link>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
