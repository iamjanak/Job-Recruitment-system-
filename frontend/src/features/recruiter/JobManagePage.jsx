import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, ExternalLink, Pencil, Send, Sparkles, Trash2, XCircle } from 'lucide-react'
import { recruiter } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { JobStatusBadge, StatusBadge } from '../../components/ui/Badge'
import { ConfirmDialog } from '../../components/ui/Overlay'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { formatDate, plural, timeAgo } from '../../lib/format'
import { MatchBadge, MatchPanel } from '../../components/Match'
import { useT } from '../../i18n/I18nProvider'
import { PipelineBoard, SortToggle } from './PipelineBoard'

function CandidateShortlist({ jobId }) {
  const t = useT()
  const [open, setOpen] = useState(true)
  const [limit, setLimit] = useState('all')
  const q = useQuery({
    queryKey: ['candidate-shortlist', jobId, limit],
    queryFn: () => recruiter.shortlist(jobId, limit),
    enabled: open,
  })

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="h3">{t('shortlist.title')}</h2>
          <p className="mt-1 max-w-2xl text-[14px] leading-6 text-muted">{t('shortlist.subtitle')}</p>
        </div>
        <Button variant={open ? 'secondary' : 'primary'} size="sm" icon={Sparkles} onClick={() => setOpen((value) => !value)}>
          {t(open ? 'shortlist.hide' : 'shortlist.open')}
        </Button>
      </div>

      {open && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('shortlist.limit')}>
            {['all', '3', '5', '10'].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={limit === n}
                onClick={() => setLimit(n)}
                className={`min-h-9 rounded-control border px-3 text-[13px] font-semibold ${limit === n ? 'border-navy bg-navy text-white' : 'border-border bg-white text-navy hover:border-blue'}`}
              >
                {n === 'all' ? t('shortlist.all') : n}
              </button>
            ))}
          </div>

          {q.isLoading ? <Skeleton className="mt-4 h-32 rounded-card-sm" /> : q.isError ? <ErrorState onRetry={q.refetch} /> : (
            <>
              <p className="caption mt-3">{t('shortlist.count', { shown: q.data.results.length, total: q.data.total_candidates })}</p>
              {q.data.results.length === 0 ? (
                <p className="mt-3 rounded-card-sm bg-bg p-4 text-[14px] text-muted">{t('shortlist.empty')}</p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {q.data.results.map((candidate, index) => (
                    <li key={candidate.id} className="rounded-card-sm border border-border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-100 text-[14px] font-bold text-blue">{index + 1}</span>
                          <div className="min-w-0">
                            <p className="font-semibold text-navy">{candidate.applicant_name}</p>
                            <p className="mt-0.5 text-[13px] text-muted">
                              {[candidate.headline, candidate.city, t('pipeline.yearsExp', { n: candidate.years_experience })].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <MatchBadge match={candidate.match} />
                          <StatusBadge status={candidate.status} />
                          <Button variant="secondary" size="sm" to={`/recruiter/applications/${candidate.id}`}>{t('shortlist.review')}</Button>
                        </div>
                      </div>
                      <details className="mt-3 border-t border-border pt-3">
                        <summary className="cursor-pointer text-[13px] font-semibold text-blue">{t('shortlist.details')}</summary>
                        <MatchPanel match={candidate.match} audience="recruiter" className="mt-3" />
                      </details>
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-3 text-[12px] leading-5 text-muted">{t('shortlist.disclosure')}</p>
            </>
          )}
        </div>
      )}
    </Card>
  )
}

function Pipeline({ jobId }) {
  const [sort, setSort] = useState('recent')
  const q = useQuery({ queryKey: ['pipeline', jobId, sort], queryFn: () => recruiter.pipeline(jobId, sort === 'match' ? { sort: 'match' } : undefined) })
  if (q.isError) return <ErrorState onRetry={q.refetch} />
  if (q.isLoading) return <Skeleton className="h-64 rounded-card" />
  return <PipelineBoard data={q.data} toolbar={<SortToggle value={sort} onChange={setSort} />} />
}

export default function JobManagePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [confirm, setConfirm] = useState(null)
  const q = useQuery({ queryKey: ['recruiter-job', id], queryFn: () => recruiter.job(id) })
  const action = useMutation({
    mutationFn: (kind) => ({ publish: recruiter.publishJob, close: recruiter.closeJob, duplicate: recruiter.duplicateJob, delete: recruiter.deleteJob }[kind](id)),
    onSuccess: (data, kind) => {
      setConfirm(null)
      ;['recruiter-jobs', 'dashboard'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
      if (kind === 'duplicate') { toast('Copy saved as a draft'); navigate(`/recruiter/jobs/${data.id}/edit`) }
      else if (kind === 'delete') { toast('Draft deleted'); navigate('/recruiter/jobs') }
      else { qc.setQueryData(['recruiter-job', id], data); toast(kind === 'publish' ? 'Job published' : 'Job closed. Applicants in progress were notified.') }
    },
    onError: (e) => { setConfirm(null); const p = parseError(e); toast(Object.values(p.fields)[0] || p.message, 'error') },
  })
  if (q.isError) return (<><PageHeader title="Job" back="/recruiter/jobs" /><PageBody><ErrorState message="This job could not be found." /></PageBody></>)
  if (q.isLoading) return (<><PageHeader title="Job" back="/recruiter/jobs" /><PageBody><Skeleton className="h-64 rounded-card" /></PageBody></>)
  const j = q.data
  const problems = Object.values(j.publish_problems || {})

  return (
    <>
      <PageHeader title={j.title} back="/recruiter/jobs" />
      <PageBody className="space-y-5">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2"><JobStatusBadge status={j.status} expired={j.is_expired} hidden={j.is_hidden} /></div>
              <p className="mt-2 text-[14px] text-muted">
                {j.status === 'PUBLISHED' && `Published ${formatDate(j.published_at)} · closes ${formatDate(j.closing_date)} · ${plural(j.view_count, 'view')}`}
                {j.status === 'DRAFT' && `Draft, last edited ${timeAgo(j.updated_at)}`}
                {j.status === 'CLOSED' && `Closed ${formatDate(j.closed_at)}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {j.status !== 'CLOSED' && <Button variant="secondary" size="sm" icon={Pencil} to={`/recruiter/jobs/${j.id}/edit`}>Edit</Button>}
              {j.status === 'PUBLISHED' && <Button variant="secondary" size="sm" icon={ExternalLink} to={`/jobs/${j.slug}`}>View listing</Button>}
              <Button variant="secondary" size="sm" icon={Copy} onClick={() => action.mutate('duplicate')}>Duplicate</Button>
              {j.status === 'DRAFT' && <Button size="sm" icon={Send} onClick={() => action.mutate('publish')} loading={action.isPending && action.variables === 'publish'}>Publish</Button>}
              {j.status === 'PUBLISHED' && <Button variant="destructive" size="sm" icon={XCircle} onClick={() => setConfirm('close')}>Close job</Button>}
              {j.status === 'DRAFT' && j.application_count === 0 && <Button variant="ghost" size="sm" icon={Trash2} className="text-red-text" onClick={() => setConfirm('delete')}>Delete</Button>}
            </div>
          </div>
          {j.is_hidden && <p className="mt-3 rounded-control bg-red-100 p-3 text-[14px] text-red-text"><strong>Hidden by a moderator:</strong> {j.hidden_reason}</p>}
          {j.status === 'DRAFT' && problems.length > 0 && (
            <div className="mt-3 rounded-control bg-amber-100 p-3 text-[14px] text-amber-text">
              <p className="font-semibold">Before you can publish:</p>
              <ul className="mt-1 list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
        </Card>
        {j.status !== 'DRAFT' && (
          <>
            <CandidateShortlist jobId={j.id} />
            <Pipeline jobId={j.id} />
          </>
        )}
      </PageBody>
      <ConfirmDialog open={confirm === 'close'} onClose={() => setConfirm(null)} onConfirm={() => action.mutate('close')} loading={action.isPending} destructive
        title="Close this job?" confirmLabel="Close job" body="It disappears from search and stops accepting applications. Candidates still in progress get a notification, and you can keep moving them through the stages." />
      <ConfirmDialog open={confirm === 'delete'} onClose={() => setConfirm(null)} onConfirm={() => action.mutate('delete')} loading={action.isPending} destructive
        title="Delete this draft?" confirmLabel="Delete draft" body="This can't be undone." />
    </>
  )
}
