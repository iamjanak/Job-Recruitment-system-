import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, CheckCircle2, Clock, MapPin, Pencil, Phone, Video, XCircle } from 'lucide-react'
import { interviews } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/Overlay'
import { Textarea } from '../../components/ui/Field'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { formatWhen } from '../../components/InterviewCard'
import { useI18n } from '../../i18n/I18nProvider'
import { ScheduleInterviewModal } from './ScheduleInterviewModal'

export default function InterviewDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { t, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [edit, setEdit] = useState(false)
  const [cancel, setCancel] = useState(false)
  const [reason, setReason] = useState('')
  const q = useQuery({ queryKey: ['interview', id], queryFn: () => interviews.detail(id), refetchInterval: 30000 })
  const change = useMutation({
    mutationFn: (body) => interviews.update(id, body),
    onSuccess: (d) => { qc.setQueryData(['interview', id], d); qc.invalidateQueries({ queryKey: ['interviews'] }); setCancel(false); toast(t(d.status === 'CANCELLED' ? 'interview.cancelled' : 'interview.completed')) },
    onError: (e) => toast(parseError(e).message, 'error'),
  })
  if (q.isError) return (<><PageHeader title={t('interview.title')} back="/interviews" /><PageBody><ErrorState message={t('interview.notFound')} /></PageBody></>)
  if (q.isLoading) return (<><PageHeader title={t('interview.title')} back="/interviews" /><PageBody><Skeleton className="h-60 rounded-card" /></PageBody></>)
  const iv = q.data
  const isRecruiter = user.role === 'RECRUITER'
  const Icon = iv.mode === 'AUDIO' ? Phone : iv.mode === 'VIDEO' ? Video : MapPin
  const opensAt = new Date(new Date(iv.starts_at).getTime() - 30 * 60000)
  const appLink = isRecruiter ? `/recruiter/applications/${iv.application_id}` : `/applications/${iv.application_id}`
  return (
    <>
      <PageHeader title={t('interview.title')} subtitle={iv.vacancy_title} back="/interviews" />
      <PageBody className="space-y-4">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-control bg-amber-100 text-amber-text"><Icon className="h-6 w-6" aria-hidden="true" /></span>
              <div>
                <p className="h3">{isRecruiter ? iv.candidate_name : iv.employer_name}</p>
                <Link to={appLink} className="text-[14px] text-blue hover:underline">{iv.vacancy_title}</Link>
              </div>
            </div>
            <Badge tone={{ SCHEDULED: 'blue', COMPLETED: 'green', CANCELLED: 'neutral' }[iv.status]}>{t(`interview.status.${iv.status}`)}</Badge>
          </div>
          <dl className="mt-5 grid gap-3 rounded-card-sm bg-bg p-4 sm:grid-cols-3">
            <div className="flex gap-3"><CalendarClock className="mt-0.5 h-5 w-5 text-muted" aria-hidden="true" /><div><dt className="caption">{t('interview.when')}</dt><dd className="font-medium">{formatWhen(iv.starts_at, lang)}</dd></div></div>
            <div className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 text-muted" aria-hidden="true" /><div><dt className="caption">{t('interview.length')}</dt><dd className="font-medium">{t('interview.minutes', { n: iv.duration_minutes })}</dd></div></div>
            <div className="flex gap-3"><Icon className="mt-0.5 h-5 w-5 text-muted" aria-hidden="true" /><div><dt className="caption">{t('interview.how')}</dt><dd className="font-medium">{t(`interview.mode.${iv.mode}`)}</dd></div></div>
          </dl>
          {iv.location && <p className="mt-4 text-[15px]"><span className="font-semibold">{t('interview.address')}:</span> {iv.location}</p>}
          {iv.notes && <div className="mt-4"><p className="text-[14px] font-semibold">{t('interview.notes')}</p><p className="mt-1 whitespace-pre-line text-[15px]">{iv.notes}</p></div>}

          {iv.status === 'SCHEDULED' && iv.mode !== 'IN_PERSON' && (
            <div className="mt-5 rounded-card-sm border border-border p-4">
              {iv.can_join ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[15px] font-medium">{t(iv.call_started_at ? 'interview.callLive' : 'interview.callOpen')}</p>
                  <Button icon={iv.mode === 'AUDIO' ? Phone : Video} to={`/interviews/${iv.id}/call`}>{t('interview.join')}</Button>
                </div>
              ) : <p className="text-[14px] text-muted">{t('interview.opensAt', { time: formatWhen(opensAt.toISOString(), lang) })}</p>}
            </div>
          )}

          {isRecruiter && iv.status === 'SCHEDULED' && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
              <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEdit(true)}>{t('interview.reschedule')}</Button>
              <Button variant="secondary" size="sm" icon={CheckCircle2} onClick={() => change.mutate({ status: 'COMPLETED' })} loading={change.isPending && change.variables?.status === 'COMPLETED'}>{t('interview.markDone')}</Button>
              <Button variant="ghost" size="sm" icon={XCircle} className="text-red-text" onClick={() => setCancel(true)}>{t('interview.cancel')}</Button>
            </div>
          )}
        </Card>
        <p className="caption">{t('interview.privacyNote')}</p>
      </PageBody>
      {edit && <ScheduleInterviewModal open onClose={() => setEdit(false)} existing={iv} />}
      <ConfirmDialog open={cancel} onClose={() => setCancel(false)} destructive title={t('interview.cancelTitle')} confirmLabel={t('interview.cancel')} body={t('interview.cancelBody')}
        onConfirm={() => change.mutate({ status: 'CANCELLED', reason })} loading={change.isPending}>
        <Textarea className="mt-4" label={t('app.reason')} optional rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
    </>
  )
}
