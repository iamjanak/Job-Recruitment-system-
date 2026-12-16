import { useQuery } from '@tanstack/react-query'
import { jobs } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { EmptyState, ErrorState, ListSkeleton } from '../../components/ui/Feedback'
import { JobCard } from '../../components/JobCard'
import { Button } from '../../components/ui/Button'

export default function SavedJobsPage() {
  const q = useQuery({ queryKey: ['saved'], queryFn: () => jobs.saved() })
  return (
    <>
      <PageHeader title="Saved jobs" back="/profile" />
      <PageBody>
        {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <ListSkeleton /> : q.data.results.length ? (
          <div className="grid gap-3 md:grid-cols-2">{q.data.results.map((j) => <JobCard key={j.id} job={j} />)}</div>
        ) : <EmptyState title="No saved jobs" body="Tap the bookmark on any job to keep it here for later." action={<Button size="md" to="/jobs">Browse jobs</Button>} />}
      </PageBody>
    </>
  )
}
