import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import en from './en'
import ne from './ne'

const DICTS = { en, ne }
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ne', label: 'नेपाली' },
]
const STORAGE_KEY = 'jb_lang'


function initialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && DICTS[saved]) return saved
  } catch { /* storage may be blocked */ }
  return 'en'
}

/** Replaces {name} placeholders. Missing Nepali strings fall back to English, never to a blank. */
export function translate(lang, key, vars) {
  let text = DICTS[lang]?.[key] ?? en[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v))
  return text
}

// Without a provider (e.g. isolated component tests) components still get English text.
const I18nContext = createContext({ lang: 'en', setLang: () => {}, t: (k, v) => translate('en', k, v) })

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const setLang = useCallback((code) => {
    if (!DICTS[code]) return
    setLangState(code)
    try { localStorage.setItem(STORAGE_KEY, code) } catch { /* ignore */ }
  }, [])
  const t = useCallback((key, vars) => translate(lang, key, vars), [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useI18n = () => useContext(I18nContext)
// eslint-disable-next-line react-refresh/only-export-components
export const useT = () => useContext(I18nContext).t
