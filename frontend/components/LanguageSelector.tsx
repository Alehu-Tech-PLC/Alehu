'use client';

import { useEffect, useState } from 'react';
import { Locale, supportedLocales } from '@/lib/i18n';

export function LanguageSelector({ className = '' }: { className?: string }) {
  const [locale, setLocale] = useState<Locale>('en');
  useEffect(() => { const saved = localStorage.getItem('alehu_locale') as Locale | null; if (saved && supportedLocales.some(item => item.code === saved)) setLocale(saved); }, []);
  function change(value: Locale) { setLocale(value); localStorage.setItem('alehu_locale', value); document.documentElement.lang = value; }
  return <select aria-label="Language" value={locale} onChange={e => change(e.target.value as Locale)} className={`rounded-lg border bg-transparent px-2 py-1 text-xs ${className}`} style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>{supportedLocales.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}</select>;
}
