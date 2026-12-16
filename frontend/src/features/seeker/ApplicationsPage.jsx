import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { applications } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { EmptyState, ErrorState, ListSkeleton, Pagination, Tabs } from '../../components/ui/Feedback'
import { Button } from '../../components/ui/Button'
import { ApplicationRow } from './SeekerHome'

const TABS = [
  { value: '', label: 'All' }, { value: 'SUBMITTED', label: 'Submitted' }, { value: 'UNDER_REVIEW', label: 'Under review' },
  { value: 'SHORTLISTED', label: 'Shortlisted' }, { value: 'INTERVIEW', label: 'Interview' }, { value: 'OFFERED', label: 'Offered' },
  { value: 'HIRED', label: 'Hired' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'WITHDRAWN', label: 'Withdrawn' },
]

export default function ApplicationsPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['applications', status, page], queryFn: () => applications.list({ status: status || undefined, page }) })
  return (
    <>
      <PageHeader title="My applications" />
      <PageBody>
        <Tabs tabs={TABS} value={status} onChange={(v) => { setStatus(v); setPage(1) }} />
        <div className="mt-4">
          {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <ListSkeleton /> : q.data.results.length === 0 ? (
            <EmptyState title={status ? 'Nothing in this stage' : 'No applications yet'} body={status ? 'Applications move here when the employer updates them.' : 'Find a job you like and apply. You can track every step here.'} action={!status && <Button icon={Search} size="md" to="/jobs">Find jobs</Button>} />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">{q.data.results.map((a) => <ApplicationRow key={a.id} app={a} />)}</div>
          )}
          {q.data && <Pagination page={page} count={q.data.count} onChange={setPage} />}
        </div>
      </PageBody>
    </>
  )
}
