import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarClock } from 'lucide-react'
import { interviews } from '../../api/endpoints'
import { useAuth } from '../../auth/AuthContext'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { InterviewCard } from '../../components/InterviewCard'
import { EmptyState, ErrorState, ListSkeleton, Tabs } from '../../components/ui/Feedback'
import { useT } from '../../i18n/I18nProvider'

export default function InterviewsPage() {
  const t = useT()
  const { user } = useAuth()
  const [tab, setTab] = useState('upcoming')
  const q = useQuery({ queryKey: ['interviews', 'all'], queryFn: () => interviews.list({ page_size: 50 }) })
  const now = Date.now()
  const all = q.data?.results || []
  const upcoming = all.filter((iv) => iv.status === 'SCHEDULED' && new Date(iv.ends_at).getTime() + 3600_000 > now)
  const past = all.filter((iv) => !upcoming.includes(iv)).reverse()
  const list = tab === 'upcoming' ? upcoming : past
  return (
    <>
      <PageHeader title={t('nav.interviews')} subtitle={t('interview.pageSubtitle')} />
      <PageBody>
        <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[{ value: 'upcoming', label: `${t('interview.tabUpcoming')} (${upcoming.length})` }, { value: 'past', label: t('interview.tabPast') }]} />
        {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <ListSkeleton count={3} /> : list.length ? (
          <div className="space-y-2">{list.map((iv) => <InterviewCard key={iv.id} interview={iv} viewer={user.role === 'RECRUITER' ? 'recruiter' : 'seeker'} />)}</div>
        ) : (
          <EmptyState illustration="calendar" title={t(tab === 'upcoming' ? 'interview.noneUpcoming' : 'interview.nonePast')} body={t(user.role === 'RECRUITER' ? 'interview.emptyRecruiter' : 'interview.emptySeeker')} />
        )}
        <p className="caption mt-6 flex items-center gap-2"><CalendarClock className="h-4 w-4" aria-hidden="true" />{t('interview.timezoneNote')}</p>
      </PageBody>
    </>
  )
}
