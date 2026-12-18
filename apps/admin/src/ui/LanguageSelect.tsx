import { useTranslation } from 'react-i18next'
import { LANGUAGES, setLanguage, toLanguage, type Language } from '../i18n'
import { GlobeIcon } from './icons'

/** en / de / fr / cs / zh, remembered in zai_admin_lang. */
export function LanguageSelect({ compact }: { compact?: boolean }) {
  const { t, i18n } = useTranslation()
  const current = toLanguage(i18n.resolvedLanguage || i18n.language)
  return (
    <label className={`lang-select${compact ? ' lang-select--compact' : ''}`}>
      <GlobeIcon className="lang-select__icon" />
      <span className="visually-hidden">{t('admin.app.language')}</span>
      <select value={current} onChange={(e) => setLanguage(e.target.value as Language)}>
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>
            {compact ? l.code.toUpperCase() : l.label}
          </option>
        ))}
      </select>
    </label>
  )
}
