import clsx from 'clsx'
import { Languages } from 'lucide-react'
import { LANGUAGES, useI18n } from './I18nProvider'

/** Two-option segmented switch. Each label is written in its own language so anyone can find theirs. */
export function LanguageSwitch({ className, compact = false }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div className={clsx('flex items-center gap-2', className)} role="group" aria-label={t('lang.label')}>
      {!compact && <Languages className="h-4 w-4 text-muted" aria-hidden="true" />}
      <div className="flex rounded-control border border-border bg-white p-0.5">
        {LANGUAGES.map((l) => (
          <button
            key={l.code}
            type="button"
            lang={l.code}
            aria-pressed={lang === l.code}
            onClick={() => setLang(l.code)}
            className={clsx('h-8 rounded-[10px] px-2.5 text-[13px] font-semibold', lang === l.code ? 'bg-navy text-white' : 'text-muted hover:text-navy')}
          >
            {l.label}
          </button>
        ))}
      </div>
    </div>
  )
}
