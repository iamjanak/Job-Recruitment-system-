import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Briefcase, CalendarClock, Clock, Plus, Users } from 'lucide-react'
import { dashboard } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { StatCard } from '../../components/ui/StatCard'
import { Card, SectionHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, JobStatusBadge, StatusBadge, STATUS_META } from '../../components/ui/Badge'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Avatar } from '../../components/ui/Avatar'
import { closingLabel, plural, timeAgo } from '../../lib/format'

function Banner({ employer }) {
  if (employer.verification_status === 'VERIFIED') return null
  const rejected = employer.verification_status === 'REJECTED'
  return (
    <div className={`flex flex-col gap-3 rounded-card-sm p-4 sm:flex-row sm:items-center ${rejected ? 'bg-red-100 text-red-text' : 'bg-amber-100 text-amber-text'}`} role="status">
      <p className="flex-1 text-[14px]">
        <strong>{rejected ? 'Company verification needs changes.' : 'Your company is waiting for verification.'}</strong>{' '}
        {rejected ? employer.verification_note : 'You can write job drafts now. You can publish them once an administrator verifies your company.'}
      </p>
      <Button variant="secondary" size="sm" to="/recruiter/company">View company profile</Button>
    </div>
  )
}

export default function RecruiterDashboard() {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['dashboard', 'recruiter'], queryFn: dashboard.recruiter })
  const maxPipe = data ? Math.max(1, ...data.pipeline.map((p) => p.count)) : 1
  return (
    <>
      <PageHeader title="Dashboard" subtitle={data?.employer?.name} actions={<Button size="sm" icon={Plus} to="/recruiter/jobs/new">Post a job</Button>} />
      <PageBody className="space-y-5">
        {isError ? <ErrorState onRetry={refetch} /> : isLoading ? <Skeleton className="h-64 rounded-card" /> : (
          <>
            <Banner employer={data.employer} />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="Active jobs" value={data.stats.active_jobs} icon={Briefcase} deltaLabel={data.stats.drafts ? `${data.stats.drafts} draft${data.stats.drafts > 1 ? 's' : ''}` : undefined} />
              <StatCard label="Applicants this week" value={data.stats.applicants_this_week} icon={Users} delta={data.stats.applicants_this_week - data.stats.applicants_last_week} deltaLabel="vs last week" />
              <StatCard label="In interview" value={data.stats.in_interview} icon={CalendarClock} />
              <StatCard label="Closing in 7 days" value={data.stats.closing_soon} icon={Clock} />
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
              <Card>
                <SectionHeader title="Needs your attention" description="New applicants you haven't opened, and candidates with no update for 7+ days." />
                {data.needs_attention.length === 0 ? <EmptyState illustration="done" title="You're up to date" body="Every candidate has been reviewed recently." className="py-6" /> : (
                  <ul className="divide-y divide-border">
                    {data.needs_attention.map((a) => (
                      <li key={a.id}>
                        <Link to={`/recruiter/applications/${a.id}`} className="flex items-center gap-3 py-3 hover:text-blue">
                          <Avatar name={a.applicant_name} size={40} />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 font-semibold"><span className="truncate">{a.applicant_name}</span>{!a.seen_by_recruiter && <Badge tone="teal">New</Badge>}</p>
                            <p className="caption truncate">{a.vacancy_title} · applied {timeAgo(a.submitted_at)}</p>
                          </div>
                          <StatusBadge status={a.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card>
                <SectionHeader title="Pipeline across all jobs" />
                <ul className="space-y-2.5">
                  {data.pipeline.map((p) => (
                    <li key={p.status} className="grid grid-cols-[110px_1fr_32px] items-center gap-3 text-[14px]">
                      <span className="text-navy">{p.label}</span>
                      <span className="h-2.5 overflow-hidden rounded-full bg-bg"><span className={`block h-full rounded-full ${STATUS_META[p.status].dot}`} style={{ width: `${(p.count / maxPipe) * 100}%` }} /></span>
                      <span className="text-right font-semibold tabular-nums">{p.count}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>

            <Card>
              <SectionHeader title="Your jobs" action={<Link to="/recruiter/jobs" className="text-[14px] font-semibold text-blue hover:underline">Manage jobs</Link>} />
              {data.jobs.length === 0 ? <EmptyState title="No published jobs yet" body="Post your first job to start receiving applications." action={<Button size="md" icon={Plus} to="/recruiter/jobs/new">Post a job</Button>} className="py-6" /> : (
                <ul className="divide-y divide-border">
                  {data.jobs.map((j) => (
                    <li key={j.id}>
                      <Link to={`/recruiter/jobs/${j.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 hover:text-blue">
                        <span className="min-w-0 flex-1 font-semibold">{j.title}</span>
                        <JobStatusBadge status={j.status} expired={j.is_expired} />
                        <span className="w-full text-[13px] text-muted sm:w-auto">{plural(j.application_count, 'applicant')}{j.new_count ? `, ${j.new_count} new` : ''} · {j.status === 'PUBLISHED' ? closingLabel(j.closing_date) : 'Closed'}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </PageBody>
    </>
  )
}
