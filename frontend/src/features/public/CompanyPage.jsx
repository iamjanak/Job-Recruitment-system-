import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, MapPin, Users } from 'lucide-react'
import { jobs } from '../../api/endpoints'
import { Avatar } from '../../components/ui/Avatar'
import { VerifiedBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorState, ListSkeleton } from '../../components/ui/Feedback'
import { JobCard } from '../../components/JobCard'
import { PageBody, PageHeader } from '../../layouts/PageHeader'

export default function CompanyPage() {
  const { slug } = useParams()
  const company = useQuery({ queryKey: ['employer', slug], queryFn: () => jobs.employer(slug) })
  const list = useQuery({ queryKey: ['jobs', { employer: slug }], queryFn: () => jobs.list({ employer: slug }) })
  if (company.isError) return (<><PageHeader title="Company" back /><PageBody><ErrorState message="This company page is not available." /></PageBody></>)
  const c = company.data
  return (
    <>
      <PageHeader title={c?.name || 'Company'} back />
      <PageBody>
        {c && (
          <div className="card p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <Avatar name={c.name} src={c.logo_url} size={64} square />
              <div className="min-w-0">
                <h2 className="h1 flex flex-wrap items-center gap-2">{c.name} {c.is_verified && <VerifiedBadge />}</h2>
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-muted">
                  <span>{c.industry}</span>
                  <span className="flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{c.city}, {c.province_label}</span>
                  <span className="flex items-center gap-1"><Users className="h-4 w-4" aria-hidden="true" />{c.size_label}</span>
                </p>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line text-[15px] leading-6">{c.description}</p>
            {c.website && <Button variant="secondary" size="sm" className="mt-4" href={c.website} target="_blank" rel="noopener noreferrer" icon={ExternalLink}>Visit website</Button>}
          </div>
        )}
        <h2 className="h2 mt-6">Open jobs {c && <span className="text-muted">({c.open_jobs})</span>}</h2>
        <div className="mt-3">
          {list.isLoading ? <ListSkeleton count={2} /> : list.data?.results.length ? (
            <div className="grid gap-3 md:grid-cols-2">{list.data.results.map((j) => <JobCard key={j.id} job={j} />)}</div>
          ) : <EmptyState title="No open jobs right now" body="This employer has no jobs open at the moment." />}
        </div>
      </PageBody>
    </>
  )
}
