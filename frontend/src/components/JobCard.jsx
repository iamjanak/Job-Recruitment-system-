import clsx from 'clsx'
import { MatchBadge } from './Match'
import { useT } from '../i18n/I18nProvider'
import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Clock, MapPin, Wallet } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Avatar } from './ui/Avatar'
import { Badge, VerifiedBadge } from './ui/Badge'
import { jobs } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { useToast } from './ui/Toast'
import { closingLabel, daysUntil, salaryRange, timeAgo } from '../lib/format'
import { parseError } from '../api/client'

export function BookmarkButton({ job, className }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const m = useMutation({
    mutationFn: () => (job.is_saved ? jobs.unsave(job.slug) : jobs.save(job.slug)),
    onSuccess: (r) => {
      toast(r.saved ? 'Saved to your list' : 'Removed from saved jobs')
      qc.invalidateQueries({ queryKey: ['jobs'] })
      qc.invalidateQueries({ queryKey: ['job', job.slug] })
      qc.invalidateQueries({ queryKey: ['saved'] })
    },
    onError: (e) => toast(parseError(e).message, 'error'),
  })
  if (user && user.role !== 'JOBSEEKER') return null
  const Icon = job.is_saved ? BookmarkCheck : Bookmark
  const label = job.is_saved ? `Remove ${job.title} from saved` : `Save ${job.title}`
  if (!user) {
    return (
      <Link to={`/login?next=/jobs/${job.slug}`} aria-label={label} className={clsx('relative z-10 grid h-11 w-11 place-items-center rounded-control text-muted hover:bg-navy/5 hover:text-navy', className)}>
        <Bookmark className="h-[22px] w-[22px]" aria-hidden="true" />
      </Link>
    )
  }
  return (
    <button type="button" onClick={() => m.mutate()} disabled={m.isPending} aria-pressed={job.is_saved} aria-label={label}
      className={clsx('relative z-10 grid h-11 w-11 place-items-center rounded-control hover:bg-navy/5', job.is_saved ? 'text-blue' : 'text-muted hover:text-navy', className)}>
      <Icon className="h-[22px] w-[22px]" aria-hidden="true" fill={job.is_saved ? 'currentColor' : 'none'} />
    </button>
  )
}

/** Logo, title, company + verified, location, salary, type chips, posted X ago, closing date, bookmark. */
export function JobCard({ job }) {
  const t = useT()
  const closingSoon = daysUntil(job.closing_date) <= 5
  return (
    <article className="card relative p-4 transition-shadow focus-within:ring-2 focus-within:ring-blue hover:shadow-raised sm:p-5">
      <div className="flex items-start gap-3">
        <Avatar name={job.employer.name} src={job.employer.logo_url} size={48} square />
        <div className="min-w-0 flex-1">
          <h3 className="h3 leading-6">
            <Link to={`/jobs/${job.slug}`} className="after:absolute after:inset-0 after:rounded-card focus:outline-none">
              {job.title}
            </Link>
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-[14px] text-muted">
            <span className="truncate">{job.employer.name}</span>
            {job.employer.is_verified && <VerifiedBadge compact />}
          </p>
        </div>
        <BookmarkButton job={job} className="-mr-2 -mt-2" />
      </div>
      <dl className="mt-3 grid gap-1.5 text-[14px] text-navy">
        <div className="flex items-center gap-2">
          <dt className="sr-only">Location</dt>
          <MapPin className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <dd className="truncate">{job.work_mode === 'REMOTE' ? t('job.remote') : [job.city, job.province_label].filter(Boolean).join(', ')}</dd>
        </div>
        <div className="flex items-center gap-2">
          <dt className="sr-only">Salary</dt>
          <Wallet className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <dd className={clsx(job.salary_min == null && job.salary_max == null && 'text-muted')}>{salaryRange(job.salary_min, job.salary_max)}</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {job.match && <MatchBadge match={job.match} />}
        <Badge tone="blue">{job.employment_type_label}</Badge>
        <Badge tone="neutral">{job.work_mode_label}</Badge>
        <Badge tone="neutral">{job.experience_level_label.split(' (')[0]}</Badge>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-caption">
        <span className="text-muted">{t('job.posted', { when: timeAgo(job.published_at) })}</span>
        <span className={clsx('flex items-center gap-1 font-medium', closingSoon ? 'text-amber-text' : 'text-muted')}>
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {closingLabel(job.closing_date)}
        </span>
      </div>
    </article>
  )
}
