import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { pipelineApi } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Select } from '../../components/ui/Field'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { useT } from '../../i18n/I18nProvider'
import { PipelineBoard, SortToggle } from './PipelineBoard'

/** Every candidate across all of the recruiter's jobs on one board. */
export default function CentralPipelinePage() {
  const t = useT()
  const [job, setJob] = useState('')
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('recent')
  const [withdrawn, setWithdrawn] = useState(false)
  const params = { job: job || undefined, q: q || undefined, sort: sort === 'match' ? 'match' : undefined, include_closed: withdrawn ? '1' : undefined }
  const res = useQuery({ queryKey: ['central-pipeline', params], queryFn: () => pipelineApi.central(params), placeholderData: keepPreviousData })
  return (
    <>
      <PageHeader title={t('nav.pipeline')} subtitle={t('pipeline.centralSubtitle')} />
      <PageBody className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <form className="flex-1" role="search" onSubmit={(e) => { e.preventDefault(); setQ(text) }}>
            <label className="flex h-12 items-center gap-2 rounded-control border border-border bg-white px-3 focus-within:border-blue focus-within:ring-2 focus-within:ring-blue">
              <Search className="h-5 w-5 text-muted" aria-hidden="true" /><span className="sr-only">{t('pipeline.search')}</span>
              <input value={text} onChange={(e) => setText(e.target.value)} onBlur={() => setQ(text)} placeholder={t('pipeline.searchPlaceholder')} className="h-full w-full bg-transparent outline-none placeholder:text-muted" />
            </label>
          </form>
          <Select className="sm:w-64" aria-label={t('pipeline.filterJob')} value={job} onChange={(e) => setJob(e.target.value)} placeholder={t('pipeline.allJobs')} options={(res.data?.jobs || []).map((j) => ({ value: String(j.id), label: j.title }))} />
        </div>
        <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" className="h-4 w-4 accent-blue" checked={withdrawn} onChange={(e) => setWithdrawn(e.target.checked)} />{t('pipeline.showWithdrawn')}</label>
        {res.isError ? <ErrorState onRetry={res.refetch} /> : !res.data ? <Skeleton className="h-72 rounded-card" /> : (
          <PipelineBoard data={res.data} showJob={!job} toolbar={<SortToggle value={sort} onChange={setSort} />} />
        )}
        <p className="caption">{t('pipeline.matchNote')}</p>
      </PageBody>
    </>
  )
}
