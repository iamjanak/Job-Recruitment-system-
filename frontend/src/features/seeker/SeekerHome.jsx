import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bookmark, CalendarClock, FilePen, FileSearch, Gift, Search } from 'lucide-react'
import { dashboard, interviews } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { StatCard } from '../../components/ui/StatCard'
import { Card, SectionHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { StatusBadge } from '../../components/ui/Badge'
import { StageRail } from '../../components/ApplicationProgress'
import { JobCard } from '../../components/JobCard'
import { InterviewCard } from '../../components/InterviewCard'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Avatar } from '../../components/ui/Avatar'
import { useT } from '../../i18n/I18nProvider'
import { timeAgo } from '../../lib/format'

export function ApplicationRow({ app }) {
  const t = useT()
  return (
    <Link to={`/applications/${app.id}`} className="block rounded-card-sm border border-border bg-white p-4 hover:border-blue/50 focus-visible:ring-2 focus-visible:ring-blue">
      <div className="flex items-start gap-3">
        <Avatar name={app.vacancy.employer.name} src={app.vacancy.employer.logo_url} size={40} square />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{app.vacancy.title}</p>
          <p className="caption truncate">{app.vacancy.employer.name} · {t('common.updated', { when: timeAgo(app.last_status_at) })}</p>
        </div>
        <StatusBadge status={app.status} />
      </div>
      <div className="mt-3"><StageRail status={app.status} compact /></div>
      {app.unread_messages > 0 && <p className="mt-2 text-[13px] font-semibold text-blue">{t(app.unread_messages === 1 ? 'common.newMessage' : 'common.newMessages', { n: app.unread_messages })}</p>}
    </Link>
  )
}

export default function SeekerHome() {
  const { user } = useAuth()
  const t = useT()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['dashboard', 'seeker'], queryFn: dashboard.seeker })
  const upcoming = useQuery({ queryKey: ['interviews', 'upcoming'], queryFn: () => interviews.list({ upcoming: 1 }) })
  const ivs = upcoming.data?.results || []
  const viewAll = (to) => <Link to={to} className="text-[14px] font-semibold text-blue hover:underline">{t('common.viewAll')}</Link>

  return (
    <>
      <PageHeader title={t('home.hi', { name: user.first_name })} subtitle={t('home.subtitle')} />
      <PageBody className="space-y-5">
        {isError ? <ErrorState onRetry={refetch} /> : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {isLoading ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[116px] rounded-card" />) : (
                <>
                  <StatCard label={t('home.active')} value={data.stats.active} icon={FileSearch} />
                  <StatCard label={t('home.interviews')} value={data.stats.interviews} icon={CalendarClock} />
                  <StatCard label={t('home.offers')} value={data.stats.offers} icon={Gift} />
                  <StatCard label={t('home.saved')} value={data.stats.saved} icon={Bookmark} />
                </>
              )}
            </div>

            {ivs.length > 0 && (
              <Card>
                <SectionHeader title={t('interview.upcoming')} action={viewAll('/interviews')} />
                <div className="space-y-2">{ivs.slice(0, 3).map((iv) => <InterviewCard key={iv.id} interview={iv} />)}</div>
              </Card>
            )}

            {data && data.profile_completeness < 100 && (
              <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="h3">{t('home.profilePct', { pct: data.profile_completeness })}</p>
                  <p className="mt-0.5 text-[14px] text-muted">{t('home.profileHint')}</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuenow={data.profile_completeness} aria-valuemin={0} aria-valuemax={100} aria-label={t('home.profileMeter')}>
                    <div className="h-full rounded-full bg-teal" style={{ width: `${data.profile_completeness}%` }} />
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:items-end">
                  <Button variant="secondary" size="md" to="/profile">{t('home.completeProfile')}</Button>
                  <Button variant="ghost" size="md" icon={FilePen} to="/cv-builder">{t('nav.cvBuilder')}</Button>
                </div>
              </Card>
            )}

            <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
              <Card>
                <SectionHeader title={t('home.yourApplications')} action={viewAll('/applications')} />
                {isLoading ? <Skeleton className="h-40" /> : data.recent_applications.length ? (
                  <div className="space-y-3">{data.recent_applications.map((a) => <ApplicationRow key={a.id} app={a} />)}</div>
                ) : (
                  <EmptyState title={t('home.noApps')} body={t('home.noAppsBody')} action={<Button size="md" icon={Search} to="/jobs">{t('public.findJobs')}</Button>} className="py-6" />
                )}
              </Card>
              <Card>
                <SectionHeader title={t('home.updates')} />
                {isLoading ? <Skeleton className="h-40" /> : data.recent_updates.length ? (
                  <ul className="divide-y divide-border">
                    {data.recent_updates.map((n) => (
                      <li key={n.id} className="py-3 first:pt-0">
                        <Link to={n.link || '/notifications'} className="block hover:text-blue">
                          <p className="text-[14px] font-semibold">{n.title}</p>
                          <p className="caption mt-0.5 line-clamp-2">{n.body}</p>
                          <p className="caption mt-1">{timeAgo(n.created_at)}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-[14px] text-muted">{t('home.noUpdates')}</p>}
              </Card>
            </div>

            <section>
              <SectionHeader title={t('home.matchTitle')} description={t('home.matchDesc')} action={<Link to="/jobs?ordering=match" className="text-[14px] font-semibold text-blue hover:underline">{t('home.searchAll')}</Link>} />
              {isLoading ? <Skeleton className="h-40" /> : data.recommended_jobs.length ? (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.recommended_jobs.map((j) => <JobCard key={j.id} job={j} />)}</div>
              ) : <EmptyState title={t('home.noMatch')} body={t('home.noMatchBody')} action={<Button size="md" variant="secondary" to="/profile">{t('home.addSkills')}</Button>} />}
            </section>
          </>
        )}
      </PageBody>
    </>
  )
}
