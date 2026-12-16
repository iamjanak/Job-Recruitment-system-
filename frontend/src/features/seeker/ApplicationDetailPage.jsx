import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, MessageSquare } from 'lucide-react'
import { applications, interviews } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card } from '../../components/ui/Card'
import { Avatar } from '../../components/ui/Avatar'
import { StatusBadge, VerifiedBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ApplicationTimeline, StageRail } from '../../components/ApplicationProgress'
import { StageFunnel } from '../../components/StageFunnel'
import { MatchPanel } from '../../components/Match'
import { InterviewCard } from '../../components/InterviewCard'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { ConfirmDialog } from '../../components/ui/Overlay'
import { Textarea } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'
import { useT } from '../../i18n/I18nProvider'
import { LiveStatus } from '../../layouts/AppShell'
import { formatDate } from '../../lib/format'

export default function ApplicationDetailPage() {
  const { id } = useParams()
  const qc = useQueryClient()
  const toast = useToast()
  const t = useT()
  const [confirm, setConfirm] = useState(false)
  const [reason, setReason] = useState('')
  const { data: app, isLoading, isError, refetch } = useQuery({ queryKey: ['application', id], queryFn: () => applications.detail(id) })
  const ivs = useQuery({ queryKey: ['interviews', 'application', id], queryFn: () => interviews.list({ application: id }) })
  const withdraw = useMutation({
    mutationFn: () => applications.withdraw(id, reason),
    onSuccess: (d) => { qc.setQueryData(['application', id], d); qc.invalidateQueries({ queryKey: ['applications'] }); setConfirm(false); toast(t('app.withdrawn')) },
    onError: (e) => toast(parseError(e).message, 'error'),
  })

  if (isError) return (<><PageHeader title={t('app.title')} back="/applications" /><PageBody><ErrorState message={t('app.notFound')} onRetry={refetch} /></PageBody></>)
  if (isLoading) return (<><PageHeader title={t('app.title')} back="/applications" /><PageBody><Skeleton className="h-64 rounded-card" /></PageBody></>)

  const timeline = [...app.timeline].reverse()
  const interviewList = ivs.data?.results || []
  return (
    <>
      <PageHeader title={app.vacancy.title} subtitle={app.vacancy.employer.name} back="/applications" />
      <PageBody>
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <Card>
              <div className="flex items-start gap-3">
                <Avatar name={app.vacancy.employer.name} src={app.vacancy.employer.logo_url} size={48} square />
                <div className="min-w-0 flex-1">
                  <Link to={`/jobs/${app.vacancy.slug}`} className="h3 hover:text-blue hover:underline">{app.vacancy.title}</Link>
                  <p className="flex items-center gap-1 text-[14px] text-muted">{app.vacancy.employer.name}{app.vacancy.employer.is_verified && <VerifiedBadge compact />}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-3 text-[14px] text-muted">{t('app.currentStatus')}<LiveStatus /></p>
                <StatusBadge status={app.status} />
              </div>
              <div className="mt-3"><StageRail status={app.status} /></div>
            </Card>
            {interviewList.length > 0 && (
              <Card>
                <h2 className="h3 mb-3">{t('interview.yourInterviews')}</h2>
                <div className="space-y-2">{interviewList.map((iv) => <InterviewCard key={iv.id} interview={iv} />)}</div>
              </Card>
            )}
            {app.progress?.total_applicants > 1 && (
              <Card>
                <h2 className="h3 mb-3">{t('funnel.title')}</h2>
                <StageFunnel progress={app.progress} />
              </Card>
            )}
            <Card>
              <h2 className="h3 mb-4">{t('app.history')}</h2>
              <ApplicationTimeline items={timeline} />
              <p className="caption mt-4 border-t border-border pt-3">{t('app.historyNote')}</p>
            </Card>
          </div>
          <div className="space-y-4">
            <Card>
              <h2 className="h3">{t('app.yours')}</h2>
              <dl className="mt-3 space-y-2 text-[14px]">
                <div className="flex justify-between gap-2"><dt className="text-muted">{t('app.applied')}</dt><dd>{formatDate(app.submitted_at)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">{t('app.cvSent')}</dt><dd className="flex min-w-0 items-center gap-1"><FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" /><span className="truncate">{app.resume_name || t('app.notAvailable')}</span></dd></div>
              </dl>
              {app.cover_letter && <details className="mt-3 text-[14px]"><summary className="cursor-pointer font-medium text-blue">{t('app.coverLetter')}</summary><p className="mt-2 whitespace-pre-line">{app.cover_letter}</p></details>}
              <div className="mt-4 flex flex-col gap-2">
                {app.conversation_id && app.status !== 'WITHDRAWN' && <Button icon={MessageSquare} to={`/messages/${app.conversation_id}`} size="md">{t('app.message')}</Button>}
                {app.can_withdraw && <Button variant="secondary" size="md" onClick={() => setConfirm(true)}>{t('app.withdraw')}</Button>}
              </div>
            </Card>
            {app.match && <MatchPanel match={app.match} />}
          </div>
        </div>
      </PageBody>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => withdraw.mutate()} loading={withdraw.isPending} destructive
        title={t('app.withdrawTitle')} confirmLabel={t('app.withdrawConfirm')} body={t('app.withdrawBody', { employer: app.vacancy.employer.name })}>
        <Textarea className="mt-4" label={t('app.reason')} optional rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
    </>
  )
}
