import { useState } from 'react'
import { MatchPanel } from '../../components/Match'
import { useT } from '../../i18n/I18nProvider'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Briefcase, Building2, CalendarClock, CheckCircle2, ExternalLink, Flag, GraduationCap, Layers, MapPin, Share2, Users, Wallet } from 'lucide-react'
import { jobs, profile, reports } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { Avatar } from '../../components/ui/Avatar'
import { Badge, StatusBadge, VerifiedBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { FormError, Select, Textarea } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Overlay'
import { useToast } from '../../components/ui/Toast'
import { BookmarkButton } from '../../components/JobCard'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { closingLabel, formatDate, salaryRange, timeAgo } from '../../lib/format'

function Section({ title, items, icon: Icon }) {
  if (!items?.length) return null
  return (
    <section className="mt-6">
      <h2 className="h3 flex items-center gap-2"><Icon className="h-5 w-5 text-teal" aria-hidden="true" />{title}</h2>
      <ul className="mt-2 space-y-2">
        {items.map((t, i) => (
          <li key={i} className="flex gap-2.5 text-[15px] leading-6"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted" aria-hidden="true" />{t}</li>
        ))}
      </ul>
    </section>
  )
}

function ApplyModal({ job, open, onClose }) {
  const t = useT()
  const qc = useQueryClient()
  const toast = useToast()
  const me = useQuery({ queryKey: ['profile'], queryFn: profile.get, enabled: open })
  const [resumeId, setResumeId] = useState('')
  const [cover, setCover] = useState('')
  const [error, setError] = useState('')
  const resumes = me.data?.resumes || []
  const chosen = resumeId || resumes.find((r) => r.is_default)?.id || resumes[0]?.id || ''
  const m = useMutation({
    mutationFn: () => jobs.apply(job.slug, { resume_id: chosen ? Number(chosen) : null, cover_letter: cover }),
    onSuccess: () => {
      toast(t('apply.sent'))
      qc.invalidateQueries({ queryKey: ['job', job.slug] })
      qc.invalidateQueries({ queryKey: ['applications'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      onClose()
    },
    onError: (e) => setError(parseError(e).message),
  })
  return (
    <Modal open={open} onClose={onClose} title={t('apply.title', { title: job.title })}
      footer={resumes.length ? <><Button variant="secondary" onClick={onClose}>{t('action.cancel')}</Button><Button onClick={() => m.mutate()} loading={m.isPending}>{t('apply.send')}</Button></> : null}>
      {me.isLoading ? <Skeleton className="h-24" /> : !resumes.length ? (
        <div className="text-center">
          <p className="text-[15px]">{t('apply.needCv')}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Button to="/cv-builder" full>{t('apply.buildCv')}</Button>
            <Button to="/profile#cv" variant="secondary" full>{t('apply.uploadCv')}</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <FormError message={error} />
          <Select label={t('apply.cv')} value={chosen} onChange={(e) => setResumeId(e.target.value)} options={resumes.map((r) => ({ value: r.id, label: `${r.original_name}${r.is_default ? ` (${t('apply.default')})` : ''}` }))} helper={t('apply.cvHelper')} />
          <Textarea label={t('apply.cover')} optional rows={6} maxLength={3000} value={cover} onChange={(e) => setCover(e.target.value)} placeholder={t('apply.coverPlaceholder', { employer: job.employer.name })} />
          <p className="caption">{t('apply.shared', { employer: job.employer.name })}</p>
        </div>
      )}
    </Modal>
  )
}

function ReportModal({ targetType, targetId, open, onClose }) {
  const toast = useToast()
  const [reason, setReason] = useState('MISLEADING')
  const [details, setDetails] = useState('')
  const [error, setError] = useState('')
  const m = useMutation({
    mutationFn: () => reports.create({ target_type: targetType, target_id: targetId, reason, details }),
    onSuccess: () => { toast('Report sent. A moderator will review it.'); onClose() },
    onError: (e) => setError(parseError(e).fields.detail || parseError(e).message),
  })
  return (
    <Modal open={open} onClose={onClose} title="Report this job" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="destructive" onClick={() => m.mutate()} loading={m.isPending}>Send report</Button></>}>
      <div className="flex flex-col gap-4">
        <FormError message={error} />
        <Select label="What's wrong?" value={reason} onChange={(e) => setReason(e.target.value)} options={[
          { value: 'MISLEADING', label: 'Misleading or inaccurate information' }, { value: 'SPAM', label: 'Spam or scam' },
          { value: 'DISCRIMINATORY', label: 'Discriminatory content' }, { value: 'OFFENSIVE', label: 'Offensive content' }, { value: 'OTHER', label: 'Other' },
        ]} />
        <Textarea label="Details" optional rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
      </div>
    </Modal>
  )
}

export default function JobDetailPage() {
  const { slug } = useParams()
  const t = useT()
  const { user } = useAuth()
  const toast = useToast()
  const [applyOpen, setApplyOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const { data: job, isLoading, isError, error, refetch } = useQuery({ queryKey: ['job', slug], queryFn: () => jobs.detail(slug) })

  if (isLoading) return (<><PageHeader title={t('job.details')} back /><PageBody><div className="card space-y-3 p-5"><Skeleton className="h-12 w-12" /><Skeleton className="h-6 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-32 w-full" /></div></PageBody></>)
  if (isError) return (<><PageHeader title={t('job.details')} back /><PageBody><ErrorState message={error?.response?.status === 404 ? t('job.gone') : t('job.loadError')} onRetry={error?.response?.status === 404 ? undefined : refetch} /></PageBody></>)

  const seeker = user?.role === 'JOBSEEKER'
  const facts = [
    [Wallet, t('job.salary'), salaryRange(job.salary_min, job.salary_max)],
    [MapPin, t('job.location'), job.work_mode === 'REMOTE' ? t('job.remote') : [job.city, job.province_label].filter(Boolean).join(', ')],
    [Briefcase, t('search.jobType'), `${job.employment_type_label} · ${job.work_mode_label}`],
    [Layers, t('search.experience'), job.experience_level_label],
    [Users, t('job.openings'), job.openings],
    [CalendarClock, t('job.closingDate'), `${formatDate(job.closing_date)} (${closingLabel(job.closing_date).replace(/^Closes /, '').replace(/^Closed$/, 'closed')})`],
  ]

  const applyArea = job.my_application ? (
    <div className="rounded-card-sm bg-blue-100/60 p-4">
      <p className="flex items-center gap-2 text-[15px] font-semibold"><CheckCircle2 className="h-5 w-5 text-blue" aria-hidden="true" />{t('job.youApplied', { date: formatDate(job.my_application.submitted_at) })}</p>
      <div className="mt-2 flex items-center justify-between gap-3"><StatusBadge status={job.my_application.status} /><Link to={`/applications/${job.my_application.id}`} className="text-[14px] font-semibold text-blue hover:underline">{t('job.track')}</Link></div>
    </div>
  ) : !job.is_open_for_applications ? (
    <p className="rounded-card-sm bg-bg p-4 text-[15px] text-muted">{t('job.notAccepting')}</p>
  ) : seeker ? (
    <Button full onClick={() => setApplyOpen(true)}>{t('job.applyNow')}</Button>
  ) : !user ? (
    <Button full to={`/login?next=/jobs/${job.slug}`}>{t('job.signInToApply')}</Button>
  ) : null

  return (
    <>
      <PageHeader title={job.title} subtitle={job.employer.name} back actions={<>
        <button type="button" className="grid h-11 w-11 place-items-center rounded-control hover:bg-navy/5" aria-label={t('job.copyLink')}
          onClick={() => { navigator.clipboard?.writeText(window.location.href); toast(t('job.linkCopied')) }}><Share2 className="h-5 w-5" aria-hidden="true" /></button>
        {seeker && <BookmarkButton job={job} />}
      </>} />
      <PageBody className="pb-28 lg:pb-4">
        <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-6">
          <article className="card p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <Avatar name={job.employer.name} src={job.employer.logo_url} size={56} square />
              <div className="min-w-0">
                <h2 className="h1">{job.title}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-[15px] text-muted">
                  <Link to={`/companies/${job.employer.slug}`} className="font-medium text-navy hover:text-blue hover:underline">{job.employer.name}</Link>
                  {job.employer.is_verified && <VerifiedBadge />}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {job.category && <Badge tone="teal">{job.category}</Badge>}
              <Badge tone="blue">{job.employment_type_label}</Badge>
              <Badge>{job.work_mode_label}</Badge>
            </div>
            <dl className="mt-5 grid gap-3 rounded-card-sm bg-bg p-4 sm:grid-cols-2">
              {facts.map(([Icon, k, v]) => (
                <div key={k} className="flex gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                  <div><dt className="caption">{k}</dt><dd className="text-[15px] font-medium">{v}</dd></div>
                </div>
              ))}
            </dl>
            {job.match && <MatchPanel match={job.match} className="mt-5 lg:hidden" />}
            {job.description && <section className="mt-6"><h2 className="h3">{t('job.aboutRole')}</h2><p className="mt-2 whitespace-pre-line text-[15px] leading-6">{job.description}</p></section>}
            <Section title={t('job.responsibilities')} items={job.responsibilities} icon={Briefcase} />
            <Section title={t('job.qualifications')} items={job.qualifications} icon={GraduationCap} />
            {job.skills.length > 0 && (
              <section className="mt-6"><h2 className="h3">{t('job.skills')}</h2><div className="mt-2 flex flex-wrap gap-2">{job.skills.map((s) => <Badge key={s} tone="blue">{s}</Badge>)}</div></section>
            )}
            <Section title={t('job.benefits')} items={job.benefits} icon={CheckCircle2} />
            <p className="caption mt-6 border-t border-border pt-4">{t('job.posted', { when: timeAgo(job.published_at) })} · {t('job.lastUpdated', { when: timeAgo(job.updated_at) })}</p>
          </article>

          <aside className="mt-4 space-y-4 lg:mt-0">
            <div className="card hidden p-5 lg:block">{applyArea}</div>
            {job.match && <MatchPanel match={job.match} className="hidden lg:block" />}
            <div className="card p-5">
              <h2 className="h3 flex items-center gap-2"><Building2 className="h-5 w-5 text-muted" aria-hidden="true" />{t('job.aboutEmployer')}</h2>
              <p className="mt-2 line-clamp-5 text-[14px] leading-[21px] text-navy">{job.employer.description}</p>
              <dl className="mt-3 space-y-1 text-[14px]">
                <div className="flex justify-between gap-2"><dt className="text-muted">{t('job.industry')}</dt><dd>{job.employer.industry}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">{t('job.size')}</dt><dd>{job.employer.size_label}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">{t('job.location')}</dt><dd>{job.employer.city}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" to={`/companies/${job.employer.slug}`}>{t('job.viewCompany')}</Button>
                {job.employer.website && <Button variant="ghost" size="sm" href={job.employer.website} target="_blank" rel="noopener noreferrer" icon={ExternalLink}>{t('job.website')}</Button>}
              </div>
            </div>
            {user && (
              <button type="button" onClick={() => setReportOpen(true)} className="flex items-center gap-2 px-1 text-[14px] text-muted hover:text-red-text">
                <Flag className="h-4 w-4" aria-hidden="true" />{t('job.report')}
              </button>
            )}
          </aside>
        </div>
      </PageBody>
      {applyArea && <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-white p-3 lg:hidden" style={!user ? { bottom: 0 } : undefined}>{applyArea}</div>}
      {seeker && <ApplyModal job={job} open={applyOpen} onClose={() => setApplyOpen(false)} />}
      {user && <ReportModal targetType="VACANCY" targetId={job.id} open={reportOpen} onClose={() => setReportOpen(false)} />}
    </>
  )
}
