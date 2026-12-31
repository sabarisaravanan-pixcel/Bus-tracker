import { en, ta } from './copy.ts'
import { hi } from './languages/hi.ts'
import { ml } from './languages/ml.ts'
import { kn } from './languages/kn.ts'
import { te } from './languages/te.ts'
import { tcy } from './languages/tcy.ts'
import { kok } from './languages/kok.ts'

export const translations = { en, ta, hi, ml, kn, te, tcy, kok }
export type Locale = keyof typeof translations
export type Copy = typeof en
export const languageNames: Record<Locale, string> = {
  en: 'English',
  ta: 'தமிழ்',
  hi: 'हिन्दी',
  ml: 'മലയാളം',
  kn: 'ಕನ್ನಡ',
  te: 'తెలుగు',
  tcy: 'ತುಳು',
  kok: 'कोंकणी',
}
export function readLocale(value: string | null): Locale {
  return value && Object.hasOwn(translations, value) ? (value as Locale) : 'en'
}
