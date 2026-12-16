import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { analytics } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card, SectionHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { BarSeries, HBars, Kpi, PeriodPicker } from '../../components/Charts'
import { useT } from '../../i18n/I18nProvider'
import { downloadFile } from '../seeker/ProfileSections'

function useExport(base, days) {
  const toast = useToast()
  const t = useT()
  const [busy, setBusy] = useState('')
  const run = async (kind) => {
    setBusy(kind)
    try { await downloadFile(`/api/v1/${base}/exports/${kind}.csv?days=${days}`, `jobbridge-${kind}-${days === 'all' ? 'all' : `${days}d`}.csv`) }
    catch { toast(t('analytics.exportFailed'), 'error') }
    finally { setBusy('') }
  }
  return [busy, run]
}

const hours = (h, t) => (h === null || h === undefined ? t('analytics.na') : h < 1 ? t('analytics.underHour') : h < 48 ? t('analytics.hours', { n: Math.round(h) }) : t('analytics.days', { n: Math.round(h / 24) }))

function Loading() {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-card" />)}<Skeleton className="h-64 rounded-card sm:col-span-2 lg:col-span-4" /></div>
}

function FunnelCard({ funnel }) {
  const t = useT()
  return (
    <Card>
      <SectionHeader title={t('analytics.funnel')} description={t('analytics.funnelHelp')} />
      <HBars rows={funnel.map((f) => ({ ...f, label: t(`status.${f.status}`) }))} suffix={(r) => <span className="ml-1.5 font-normal text-muted">{r.rate}%</span>} />
    </Card>
  )
}

function SeriesCard({ title, data, empty }) {
  const t = useT()
  const total = data.reduce((n, d) => n + d.count, 0)
  return (
    <Card>
      <SectionHeader title={title} description={t('analytics.totalInPeriod', { n: total })} />
      {total ? <BarSeries data={data} label={title} /> : <p className="py-8 text-center text-[14px] text-muted">{empty || t('analytics.noData')}</p>}
    </Card>
  )
}

export function RecruiterAnalyticsPage() {
  const t = useT()
  const [days, setDays] = useState('30')
  const [busy, exportCsv] = useExport('recruiter', days)
  const q = useQuery({ queryKey: ['recruiter-analytics', days], queryFn: () => analytics.recruiter({ days }), placeholderData: keepPreviousData })
  const d = q.data
  return (
    <>
      <PageHeader title={t('nav.analytics')} subtitle={t('analytics.recruiterSubtitle')} />
      <PageBody className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PeriodPicker value={days} onChange={setDays} />
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={Download} loading={busy === 'applications'} onClick={() => exportCsv('applications')}>{t('analytics.exportApplications')}</Button>
            <Button variant="secondary" size="sm" icon={Download} loading={busy === 'jobs'} onClick={() => exportCsv('jobs')}>{t('analytics.exportJobs')}</Button>
          </div>
        </div>
        {q.isError ? <ErrorState onRetry={q.refetch} /> : !d ? <Loading /> : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label={t('analytics.applications')} value={d.totals.applications} />
              <Kpi label={t('analytics.interviews')} value={d.totals.interviews} />
              <Kpi label={t('analytics.hired')} value={d.totals.hired} />
              <Kpi label={t('analytics.firstResponse')} value={hours(d.totals.avg_first_response_hours, t)} hint={d.totals.avg_days_to_hire !== null ? t('analytics.daysToHire', { n: d.totals.avg_days_to_hire }) : t('analytics.daysToHireNone')} />
            </div>
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <SeriesCard title={t('analytics.applicationsOverTime')} data={d.applications_over_time} />
              <FunnelCard funnel={d.funnel} />
            </div>
            <Card padded={false}>
              <div className="p-5 pb-3"><SectionHeader title={t('analytics.perJob')} description={t('analytics.perJobHelp', { views: d.totals.views })} /></div>
              {d.per_job.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-[14px]">
                    <thead className="border-y border-border bg-bg text-[13px] text-muted">
                      <tr>{['job', 'views', 'applications', 'conversion', 'shortlisted', 'interviewsCol', 'hiredCol'].map((k) => <th key={k} scope="col" className={`px-4 py-2.5 font-medium ${k === 'job' ? '' : 'text-right'}`}>{t(`analytics.col.${k}`)}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {d.per_job.map((r) => (
                        <tr key={r.id}>
                          <th scope="row" className="max-w-[260px] truncate px-4 py-2.5 font-semibold">{r.title}</th>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.views}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.applications}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.view_to_apply === null ? '–' : `${r.view_to_apply}%`}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.shortlisted}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.interviews}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.hired}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="px-5 pb-5 text-[14px] text-muted">{t('analytics.noJobs')}</p>}
            </Card>
            <p className="caption">{t('analytics.dataNote')}</p>
          </>
        )}
      </PageBody>
    </>
  )
}

export function AdminAnalyticsPage() {
  const t = useT()
  const [days, setDays] = useState('30')
  const [busy, exportCsv] = useExport('admin', days)
  const q = useQuery({ queryKey: ['admin-analytics', days], queryFn: () => analytics.admin({ days }), placeholderData: keepPreviousData })
  const d = q.data
  return (
    <>
      <PageHeader title={t('nav.analytics')} subtitle={t('analytics.adminSubtitle')} />
      <PageBody className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PeriodPicker value={days} onChange={setDays} />
          <div className="flex flex-wrap gap-2">
            {['applications', 'jobs', 'users'].map((k) => <Button key={k} variant="secondary" size="sm" icon={Download} loading={busy === k} onClick={() => exportCsv(k)}>{t(`analytics.export.${k}`)}</Button>)}
          </div>
        </div>
        {q.isError ? <ErrorState onRetry={q.refetch} /> : !d ? <Loading /> : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Kpi label={t('analytics.newUsers')} value={d.totals.new_users} hint={t('analytics.userSplit', { s: d.totals.new_jobseekers, r: d.totals.new_recruiters })} />
              <Kpi label={t('analytics.jobsPublished')} value={d.totals.jobs_published} />
              <Kpi label={t('analytics.applications')} value={d.totals.applications} hint={t('analytics.hiredN', { n: d.totals.hired })} />
              <Kpi label={t('analytics.firstResponse')} value={hours(d.totals.avg_first_response_hours, t)} hint={d.totals.avg_days_to_hire !== null ? t('analytics.daysToHire', { n: d.totals.avg_days_to_hire }) : t('analytics.daysToHireNone')} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <SeriesCard title={t('analytics.applicationsOverTime')} data={d.applications_over_time} />
              <SeriesCard title={t('analytics.registrationsOverTime')} data={d.registrations_over_time} />
              <SeriesCard title={t('analytics.jobsOverTime')} data={d.jobs_over_time} />
              <FunnelCard funnel={d.funnel} />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <Card><SectionHeader title={t('analytics.topCategories')} />{d.top_categories.length ? <HBars rows={d.top_categories} labelKey="name" valueKey="applications" /> : <p className="text-[14px] text-muted">{t('analytics.noData')}</p>}</Card>
              <Card><SectionHeader title={t('analytics.topEmployers')} />{d.top_employers.length ? <HBars rows={d.top_employers} labelKey="name" valueKey="applications" /> : <p className="text-[14px] text-muted">{t('analytics.noData')}</p>}</Card>
              <Card><SectionHeader title={t('analytics.byProvince')} />{d.jobs_by_province.length ? <HBars rows={d.jobs_by_province} /> : <p className="text-[14px] text-muted">{t('analytics.noData')}</p>}</Card>
            </div>
            <p className="caption">{t('analytics.dataNote')}</p>
          </>
        )}
      </PageBody>
    </>
  )
}
