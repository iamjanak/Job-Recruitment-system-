import clsx from 'clsx'
import { Users } from 'lucide-react'
import { useT } from '../i18n/I18nProvider'

/**
 * How the field narrows for one job: applied → reviewed → shortlisted → interview → offer → hired.
 * Counts only; no other applicant is ever identified. One hue (blue) for magnitude, with the stages
 * the viewer has reached drawn solid and the rest drawn light, plus a text label on each row.
 */
export function StageFunnel({ progress }) {
  const t = useT()
  if (!progress || !progress.total_applicants) return null
  const max = progress.total_applicants
  const cur = progress.current
  return (
    <div>
      {cur && (
        <p className="mb-3 flex items-start gap-2 rounded-control bg-blue-100 p-3 text-[14px] font-medium text-blue-text">
          <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {cur.count > 1
            ? t('funnel.youAreOneOf', { count: cur.count, stage: t(`status.${cur.status}`).toLowerCase(), total: cur.of })
            : t('funnel.youAreFirst', { stage: t(`status.${cur.status}`).toLowerCase(), total: cur.of })}
        </p>
      )}
      <ol className="space-y-2">
        {progress.stages.map((s) => (
          <li key={s.status} className="grid grid-cols-[96px_1fr_36px] items-center gap-2 text-[13px] sm:grid-cols-[120px_1fr_40px]">
            <span className={clsx('truncate', s.you_reached ? 'font-semibold text-navy' : 'text-muted')}>{t(`status.${s.status}`)}</span>
            <span className="h-3 rounded-full bg-bg" aria-hidden="true">
              <span className={clsx('block h-3 rounded-full', s.you_reached ? 'bg-blue' : 'bg-blue/25')} style={{ width: `${s.count ? Math.max(4, (100 * s.count) / max) : 0}%` }} />
            </span>
            <span className="text-right font-semibold tabular-nums">{s.count}</span>
          </li>
        ))}
      </ol>
      <p className="caption mt-3">{t('funnel.privacy')}</p>
    </div>
  )
}
