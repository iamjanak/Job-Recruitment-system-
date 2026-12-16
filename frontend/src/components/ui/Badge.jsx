import clsx from 'clsx'
import { useT } from '../../i18n/I18nProvider'
import { BadgeCheck, CalendarClock, CheckCircle2, CircleDot, Eye, FileText, Gift, Send, Star, Undo2, XCircle } from 'lucide-react'

const tones = {
  blue: 'bg-blue-100 text-blue-text',
  green: 'bg-green-100 text-green-text',
  amber: 'bg-amber-100 text-amber-text',
  red: 'bg-red-100 text-red-text',
  teal: 'bg-teal-100 text-teal-text',
  neutral: 'bg-transparent text-muted ring-1 ring-inset ring-border',
}

export function Badge({ tone = 'neutral', icon: Icon, children, className }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold', tones[tone], className)}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      {children}
    </span>
  )
}

/** One map gives every status a label, colour AND icon, so status is never shown by colour alone. */
export const STATUS_META = {
  SUBMITTED: { label: 'Submitted', tone: 'blue', icon: Send, dot: 'bg-blue' },
  UNDER_REVIEW: { label: 'Under review', tone: 'blue', icon: Eye, dot: 'bg-blue' },
  SHORTLISTED: { label: 'Shortlisted', tone: 'teal', icon: Star, dot: 'bg-teal' },
  INTERVIEW: { label: 'Interview', tone: 'amber', icon: CalendarClock, dot: 'bg-amber' },
  OFFERED: { label: 'Offered', tone: 'green', icon: Gift, dot: 'bg-green' },
  HIRED: { label: 'Hired', tone: 'green', icon: CheckCircle2, dot: 'bg-green' },
  REJECTED: { label: 'Rejected', tone: 'red', icon: XCircle, dot: 'bg-red' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'neutral', icon: Undo2, dot: 'bg-muted' },
}

export const JOB_STATUS_META = {
  DRAFT: { label: 'Draft', tone: 'neutral', icon: FileText },
  PUBLISHED: { label: 'Active', tone: 'green', icon: CircleDot },
  CLOSED: { label: 'Closed', tone: 'red', icon: XCircle },
}

export function StatusBadge({ status, className }) {
  const t = useT()
  const m = STATUS_META[status] || { label: status, tone: 'neutral' }
  return <Badge tone={m.tone} icon={m.icon} className={className}>{t(`status.${status}`)}</Badge>
}

export function JobStatusBadge({ status, expired, hidden }) {
  const t = useT()
  if (hidden) return <Badge tone="red" icon={XCircle}>{t('jobStatus.hidden')}</Badge>
  if (status === 'PUBLISHED' && expired) return <Badge tone="amber" icon={CalendarClock}>{t('jobStatus.expired')}</Badge>
  const m = JOB_STATUS_META[status]
  return <Badge tone={m.tone} icon={m.icon}>{t(`jobStatus.${status}`)}</Badge>
}

export function VerifiedBadge({ compact }) {
  const t = useT()
  return compact ? (
    <BadgeCheck className="h-4 w-4 shrink-0 text-teal" aria-label={t('badge.verifiedEmployer')} />
  ) : (
    <Badge tone="teal" icon={BadgeCheck}>{t('badge.verified')}</Badge>
  )
}
