import clsx from 'clsx'
import { STATUS_META } from './ui/Badge'
import { formatDateTime } from '../lib/format'

const STAGES = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED']

/**
 * Stage rail: the six forward stages as segments, filled up to the current one.
 * It answers "where am I?" at a glance, which is the transparency problem this system targets (FR-07).
 */
export function StageRail({ status, compact = false }) {
  const ended = status === 'REJECTED' || status === 'WITHDRAWN'
  const idx = STAGES.indexOf(status)
  const meta = STATUS_META[status]
  return (
    <div>
      <div className="flex gap-1" role="img" aria-label={ended ? `Application ${meta.label.toLowerCase()}` : `Stage ${idx + 1} of ${STAGES.length}: ${meta.label}`}>
        {STAGES.map((s, i) => (
          <span
            key={s}
            className={clsx(
              'h-1.5 flex-1 rounded-full',
              ended ? (status === 'REJECTED' ? 'bg-red/25' : 'bg-border') : i <= idx ? (i === idx ? STATUS_META[status].dot : 'bg-blue') : 'bg-border',
            )}
          />
        ))}
      </div>
      {!compact && (
        <div className="mt-1.5 hidden justify-between text-[11px] text-muted sm:flex" aria-hidden="true">
          {STAGES.map((s) => <span key={s} className={clsx(s === status && 'font-semibold text-navy')}>{STATUS_META[s].label}</span>)}
        </div>
      )}
    </div>
  )
}

/** Vertical stepper: coloured dot per status, timestamp, who changed it, note. */
export function ApplicationTimeline({ items }) {
  return (
    <ol className="relative">
      {items.map((item, i) => {
        const meta = STATUS_META[item.to_status]
        const Icon = meta.icon
        const last = i === items.length - 1
        return (
          <li key={item.id} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && <span className="absolute left-[15px] top-8 h-[calc(100%-24px)] w-0.5 bg-border" aria-hidden="true" />}
            <span className={clsx('relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full text-white ring-4 ring-white', meta.dot)}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className={clsx('font-semibold', last ? 'text-navy' : 'text-navy/80')}>{meta.label}</span>
                <time className="caption" dateTime={item.changed_at}>{formatDateTime(item.changed_at)}</time>
              </p>
              {item.changed_by_name && <p className="caption mt-0.5">by {item.changed_by_name}{item.visible_to_applicant === false && ' · private, not shown to the applicant'}</p>}
              {item.note && <p className="mt-1.5 rounded-control bg-bg px-3 py-2 text-[14px] text-navy">{item.note}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
