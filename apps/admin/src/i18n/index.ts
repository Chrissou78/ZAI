import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import de from './de.json'
import fr from './fr.json'
import cs from './cs.json'
import zh from './zh.json'

export type Language = 'en' | 'de' | 'fr' | 'cs' | 'zh'
export const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
  { code: 'fr', label: 'Français' },
  { code: 'cs', label: 'Čeština' },
  { code: 'zh', label: '中文' },
]

const LANG_KEY = 'zai_admin_lang'

export function toLanguage(input?: string | null): Language {
  const l = (input || '').toLowerCase()
  if (l.startsWith('de')) return 'de'
  if (l.startsWith('fr')) return 'fr'
  if (l.startsWith('zh')) return 'zh'
  if (l.startsWith('cs') || l.startsWith('cz')) return 'cs'
  return 'en'
}

function initialLanguage(): Language {
  try {
    const stored = localStorage.getItem(LANG_KEY)
    if (stored) return toLanguage(stored)
  } catch {
    /* storage blocked: fall through */
  }
  return toLanguage(typeof navigator !== 'undefined' ? navigator.language : 'en')
}

export function setLanguage(lang: Language): void {
  try {
    localStorage.setItem(LANG_KEY, lang)
  } catch {
    /* the choice still applies for this visit */
  }
  void i18n.changeLanguage(lang)
}

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
})

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    de: { translation: de },
    fr: { translation: fr },
    cs: { translation: cs },
    zh: { translation: zh },
  },
  lng: initialLanguage(),
  fallbackLng: 'en',
  supportedLngs: LANGUAGES.map((l) => l.code),
  interpolation: { escapeValue: false },
  // Same as the club, whose admin screens move here and read option lists as objects.
  returnObjects: true,
})

export default i18n
