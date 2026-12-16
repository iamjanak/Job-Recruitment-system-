import { useMemo } from 'react'
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, POSTED_WITHIN, PROVINCES, WORK_MODES } from '../lib/format'
import { useI18n } from './I18nProvider'

/** The filter option lists with labels in the current language. Values sent to the API never change. */
export function useOptions() {
  const { t, lang } = useI18n()
  return useMemo(() => {
    const tr = (arr, prefix) => arr.map((o) => ({ ...o, label: t(`opt.${prefix}.${o.value}`) }))
    return {
      PROVINCES: tr(PROVINCES, 'province'),
      EMPLOYMENT_TYPES: tr(EMPLOYMENT_TYPES, 'type'),
      WORK_MODES: tr(WORK_MODES, 'mode'),
      EXPERIENCE_LEVELS: tr(EXPERIENCE_LEVELS, 'level'),
      POSTED_WITHIN: tr(POSTED_WITHIN, 'posted'),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])
}
