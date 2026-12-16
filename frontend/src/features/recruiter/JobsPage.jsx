import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { recruiter } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Button } from '../../components/ui/Button'
import { JobStatusBadge } from '../../components/ui/Badge'
import { EmptyState, ErrorState, ListSkeleton, Pagination, Tabs } from '../../components/ui/Feedback'
import { closingLabel, formatDate, plural, timeAgo } from '../../lib/format'

export default function JobsPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['recruiter-jobs', status, page], queryFn: () => recruiter.jobs({ status: status || undefined, page }) })
  return (
    <>
      <PageHeader title="Jobs" actions={<Button size="sm" icon={Plus} to="/recruiter/jobs/new">Post a job</Button>} />
      <PageBody>
        <Tabs tabs={[{ value: '', label: 'All' }, { value: 'PUBLISHED', label: 'Active' }, { value: 'DRAFT', label: 'Drafts' }, { value: 'CLOSED', label: 'Closed' }]} value={status} onChange={(v) => { setStatus(v); setPage(1) }} />
        <div className="mt-4">
          {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <ListSkeleton /> : q.data.results.length === 0 ? (
            <EmptyState title={status === 'DRAFT' ? 'No drafts' : 'No jobs here yet'} body="Post a job with clear responsibilities, requirements and a closing date." action={<Button size="md" icon={Plus} to="/recruiter/jobs/new">Post a job</Button>} />
          ) : (
            <>
              {/* Desktop: table. Mobile: stacked cards (no sideways scrolling). */}
              <div className="card hidden overflow-hidden md:block">
                <table className="w-full text-left text-[14px]">
                  <thead className="border-b border-border bg-subtle text-muted">
                    <tr><th scope="col" className="px-4 py-3 font-medium">Job</th><th scope="col" className="px-4 py-3 font-medium">Status</th><th scope="col" className="px-4 py-3 font-medium">Applicants</th><th scope="col" className="px-4 py-3 font-medium">Closing</th><th scope="col" className="px-4 py-3 font-medium">Updated</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {q.data.results.map((j) => (
                      <tr key={j.id} className="hover:bg-bg">
                        <td className="px-4 py-3"><Link to={`/recruiter/jobs/${j.id}`} className="font-semibold text-navy hover:text-blue hover:underline">{j.title}</Link></td>
                        <td className="px-4 py-3"><JobStatusBadge status={j.status} expired={j.is_expired} hidden={j.is_hidden} /></td>
                        <td className="px-4 py-3 tabular-nums">{j.application_count}{j.new_application_count > 0 && <span className="ml-1.5 font-semibold text-teal-text">({j.new_application_count} new)</span>}</td>
                        <td className="px-4 py-3">{j.closing_date ? formatDate(j.closing_date) : '–'}</td>
                        <td className="px-4 py-3 text-muted">{timeAgo(j.updated_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="grid gap-3 md:hidden">
                {q.data.results.map((j) => (
                  <li key={j.id}>
                    <Link to={`/recruiter/jobs/${j.id}`} className="card block p-4">
                      <div className="flex items-start justify-between gap-2"><p className="font-semibold">{j.title}</p><JobStatusBadge status={j.status} expired={j.is_expired} hidden={j.is_hidden} /></div>
                      <p className="mt-2 flex items-center gap-1.5 text-[14px]"><Users className="h-4 w-4 text-muted" aria-hidden="true" />{plural(j.application_count, 'applicant')}{j.new_application_count > 0 && <span className="font-semibold text-teal-text">{`, ${j.new_application_count} new`}</span>}</p>
                      <p className="caption mt-1">{j.status === 'PUBLISHED' ? closingLabel(j.closing_date) : j.status === 'DRAFT' ? `Draft, edited ${timeAgo(j.updated_at)}` : 'Closed'}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {q.data && <Pagination page={page} count={q.data.count} onChange={setPage} />}
        </div>
      </PageBody>
    </>
  )
}
