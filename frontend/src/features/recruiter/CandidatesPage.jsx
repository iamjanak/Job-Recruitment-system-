import { useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { recruiter } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Avatar } from '../../components/ui/Avatar'
import { StatusBadge } from '../../components/ui/Badge'
import { Select } from '../../components/ui/Field'
import { EmptyState, ErrorState, ListSkeleton, Pagination, Tabs } from '../../components/ui/Feedback'
import { formatDate, plural, timeAgo } from '../../lib/format'

const TABS = [{ value: '', label: 'All' }, { value: 'SUBMITTED', label: 'New' }, { value: 'UNDER_REVIEW', label: 'Reviewing' }, { value: 'SHORTLISTED', label: 'Shortlisted' }, { value: 'INTERVIEW', label: 'Interview' }, { value: 'OFFERED', label: 'Offered' }, { value: 'HIRED', label: 'Hired' }, { value: 'REJECTED', label: 'Rejected' }]

export default function CandidatesPage() {
  const [status, setStatus] = useState('')
  const [vacancy, setVacancy] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const jobsQ = useQuery({ queryKey: ['recruiter-jobs', 'all-for-filter'], queryFn: () => recruiter.jobs({ page_size: 50 }) })
  const list = useQuery({ queryKey: ['recruiter-applications', status, vacancy, search, page], queryFn: () => recruiter.applications({ status: status || undefined, vacancy: vacancy || undefined, q: search || undefined, page }), placeholderData: keepPreviousData })
  return (
    <>
      <PageHeader title="Candidates" />
      <PageBody>
        <div className="flex flex-col gap-3 sm:flex-row">
          <form className="flex-1" role="search" onSubmit={(e) => { e.preventDefault(); setSearch(q); setPage(1) }}>
            <label className="flex h-12 items-center gap-2 rounded-control border border-border bg-white px-3 focus-within:border-blue focus-within:ring-2 focus-within:ring-blue">
              <Search className="h-5 w-5 text-muted" aria-hidden="true" /><span className="sr-only">Search candidates</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => { setSearch(q); setPage(1) }} placeholder="Search by name or headline" className="h-full w-full bg-transparent outline-none placeholder:text-muted" />
            </label>
          </form>
          <Select className="sm:w-64" aria-label="Filter by job" value={vacancy} onChange={(e) => { setVacancy(e.target.value); setPage(1) }} placeholder="All jobs" options={(jobsQ.data?.results || []).filter((j) => j.status !== 'DRAFT').map((j) => ({ value: j.id, label: j.title }))} />
        </div>
        <Tabs className="mt-3" tabs={TABS} value={status} onChange={(v) => { setStatus(v); setPage(1) }} />
        <div className="mt-4">
          {list.isError ? <ErrorState onRetry={list.refetch} /> : list.isLoading ? <ListSkeleton /> : list.data.results.length === 0 ? (
            <EmptyState title="No candidates found" body={search || status || vacancy ? 'Try a different search or filter.' : 'Candidates appear here when they apply to your jobs.'} />
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {list.data.results.map((a) => (
                <li key={a.id}>
                  <Link to={`/recruiter/applications/${a.id}`} className="card flex items-start gap-3 p-4 hover:border-blue/50">
                    <Avatar name={a.applicant_name} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 font-semibold"><span className="truncate">{a.applicant_name}</span>{!a.seen_by_recruiter && <span className="h-2 w-2 shrink-0 rounded-full bg-teal" aria-label="Not yet opened" />}</p>
                      <p className="caption truncate">{a.headline || `${plural(a.years_experience, 'year')} experience`}{a.city ? ` · ${a.city}` : ''}</p>
                      <p className="mt-1 truncate text-[13px]">{a.vacancy_title}</p>
                      <p className="caption mt-0.5">Applied {formatDate(a.submitted_at)} · updated {timeAgo(a.last_status_at)}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {list.data && <Pagination page={page} count={list.data.count} onChange={setPage} />}
        </div>
      </PageBody>
    </>
  )
}
