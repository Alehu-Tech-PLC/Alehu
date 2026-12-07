export const supportedLocales = [
  { code: 'en', label: 'English' },
  { code: 'am', label: 'አማርኛ' },
  { code: 'om', label: 'Afaan Oromoo' },
  { code: 'ti', label: 'ትግርኛ' },
] as const;

export type Locale = typeof supportedLocales[number]['code'];

export const messages: Record<Locale, Record<string, string>> = {
  en: { language: 'Language', signOut: 'Sign out' },
  am: { language: 'ቋንቋ', signOut: 'ውጣ' },
  om: { language: 'Afaan', signOut: 'Ba’i' },
  ti: { language: 'ቋንቋ', signOut: 'ውጻእ' },
};
