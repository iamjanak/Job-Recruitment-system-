import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { CalendarClock, MapPin, Phone, Video } from 'lucide-react'
import { useI18n } from '../i18n/I18nProvider'
import { Button } from './ui/Button'
import { Badge } from './ui/Badge'

const MODE_ICON = { VIDEO: Video, AUDIO: Phone, IN_PERSON: MapPin }

export function formatWhen(iso, lang) {
  return new Date(iso).toLocaleString(lang === 'ne' ? 'ne-NP' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

/** One interview: when, how, and a Join button that appears once the call window opens. */
export function InterviewCard({ interview: iv, viewer = 'seeker', compact = false }) {
  const { t, lang } = useI18n()
  const Icon = MODE_ICON[iv.mode] || CalendarClock
  const statusTone = { SCHEDULED: 'blue', COMPLETED: 'green', CANCELLED: 'neutral' }[iv.status]
  return (
    <div className={clsx('flex flex-col gap-3 sm:flex-row sm:items-center', !compact && 'rounded-card-sm border border-border bg-white p-4')}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-amber-100 text-amber-text"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <Link to={`/interviews/${iv.id}`} className="block truncate font-semibold hover:text-blue">
          {viewer === 'recruiter' ? `${iv.candidate_name} · ${iv.vacancy_title}` : `${iv.vacancy_title} · ${iv.employer_name}`}
        </Link>
        <p className="caption">{formatWhen(iv.starts_at, lang)} · {t(`interview.mode.${iv.mode}`)} · {t('interview.minutes', { n: iv.duration_minutes })}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {iv.status !== 'SCHEDULED' && <Badge tone={statusTone}>{t(`interview.status.${iv.status}`)}</Badge>}
        {iv.can_join && <Button size="sm" icon={iv.mode === 'AUDIO' ? Phone : Video} to={`/interviews/${iv.id}/call`}>{t('interview.join')}</Button>}
      </div>
    </div>
  )
}
