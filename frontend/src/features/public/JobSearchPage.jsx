import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { jobs } from '../../api/endpoints'
import { JobCard } from '../../components/JobCard'
import { Button } from '../../components/ui/Button'
import { BottomSheet } from '../../components/ui/Overlay'
import { ChoiceChips } from '../../components/ui/ChipsInput'
import { Select } from '../../components/ui/Field'
import { SalarySlider } from '../../components/ui/RangeSlider'
import { EmptyState, ErrorState, ListSkeleton, Pagination } from '../../components/ui/Feedback'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { useT } from '../../i18n/I18nProvider'
import { useOptions } from '../../i18n/options'
import { useAuth } from '../../auth/AuthContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const MULTI = ['employment_type', 'work_mode', 'experience_level', 'province']
const SORTS = ['-newest', 'closing', '-salary']

function readFilters(params) {
  const f = { q: params.get('q') || '', city: params.get('city') || '', category: params.get('category') || '', posted_within: params.get('posted_within') || '', salary_min: Number(params.get('salary_min') || 0), ordering: params.get('ordering') || '-newest' }
  for (const k of MULTI) f[k] = params.getAll(k)
  return f
}

function toParams(f, page) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(f)) {
    if (Array.isArray(v)) v.forEach((x) => p.append(k, x))
    else if (v && !(k === 'ordering' && v === '-newest')) p.set(k, v)
  }
  if (page > 1) p.set('page', page)
  return p
}

function FilterControls({ f, setF, categories }) {
  const t = useT()
  const { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, POSTED_WITHIN, PROVINCES, WORK_MODES } = useOptions()
  return (
    <div className="flex flex-col gap-6">
      <Select label={t('search.category')} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder={t('search.allCategories')} options={(categories || []).map((c) => ({ value: c.slug, label: `${c.name} (${c.open_jobs})` }))} />
      <ChoiceChips label={t('search.jobType')} multiple options={EMPLOYMENT_TYPES} value={f.employment_type} onChange={(v) => setF({ ...f, employment_type: v })} />
      <ChoiceChips label={t('search.workMode')} multiple options={WORK_MODES} value={f.work_mode} onChange={(v) => setF({ ...f, work_mode: v })} />
      <ChoiceChips label={t('search.experience')} multiple options={EXPERIENCE_LEVELS} value={f.experience_level} onChange={(v) => setF({ ...f, experience_level: v })} />
      <ChoiceChips label={t('search.province')} multiple options={PROVINCES} value={f.province} onChange={(v) => setF({ ...f, province: v })} />
      <ChoiceChips label={t('search.posted')} options={POSTED_WITHIN} value={f.posted_within} onChange={(v) => setF({ ...f, posted_within: v })} />
      <SalarySlider value={f.salary_min} onChange={(v) => setF({ ...f, salary_min: v })} label={t('search.minSalary')} />
    </div>
  )
}

export default function JobSearchPage() {
  const { user } = useAuth()
  const t = useT()
  const opts = useOptions()
  const sorts = user?.role === 'JOBSEEKER' ? ['match', ...SORTS] : SORTS
  useDocumentTitle(t('search.title'))
  const [params, setParams] = useSearchParams()
  const applied = useMemo(() => readFilters(params), [params])
  const page = Number(params.get('page') || 1)
  const [q, setQ] = useState(applied.q)
  const [sheet, setSheet] = useState(false)
  const [draft, setDraft] = useState(applied)
  useEffect(() => { setQ(applied.q) }, [applied.q])

  const apiParams = useMemo(() => {
    const p = {}
    for (const [k, v] of toParams(applied, page).entries()) p[k] = p[k] ? [].concat(p[k], v) : v
    return p
  }, [applied, page])
  const result = useQuery({ queryKey: ['jobs', apiParams], queryFn: () => jobs.list(apiParams), placeholderData: keepPreviousData })
  const cats = useQuery({ queryKey: ['categories'], queryFn: jobs.categories })

  const apply = (f, p = 1) => setParams(toParams(f, p))
  const activeCount = ['category', 'posted_within', 'city'].filter((k) => applied[k]).length + MULTI.reduce((n, k) => n + applied[k].length, 0) + (applied.salary_min ? 1 : 0)
  const chips = [
    ...MULTI.flatMap((k) => applied[k].map((v) => ({ k, v, label: ({ employment_type: opts.EMPLOYMENT_TYPES, work_mode: opts.WORK_MODES, experience_level: opts.EXPERIENCE_LEVELS, province: opts.PROVINCES })[k].find((o) => o.value === v)?.label || v }))),
    applied.category && { k: 'category', label: cats.data?.find((c) => c.slug === applied.category)?.name || applied.category },
    applied.city && { k: 'city', label: applied.city },
    applied.posted_within && { k: 'posted_within', label: opts.POSTED_WITHIN.find((o) => o.value === applied.posted_within)?.label },
    applied.salary_min && { k: 'salary_min', label: `Rs ${applied.salary_min.toLocaleString('en-IN')}+` },
  ].filter(Boolean)
  const removeChip = (c) => apply({ ...applied, [c.k]: MULTI.includes(c.k) ? applied[c.k].filter((x) => x !== c.v) : c.k === 'salary_min' ? 0 : '' })

  const results = (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[14px] text-muted" aria-live="polite">
          {result.data ? <><span className="font-semibold text-navy">{result.data.count}</span> {t(result.data.count === 1 ? 'search.job' : 'search.jobs')}</> : t('search.searching')}
        </p>
        <label className="flex items-center gap-2 text-[14px]">
          <span className="text-muted">{t('search.sort')}</span>
          <select value={applied.ordering} onChange={(e) => apply({ ...applied, ordering: e.target.value })} className="h-10 rounded-control border border-border bg-white px-2 text-[14px] font-medium focus:outline-none focus:ring-2 focus:ring-blue">
            {sorts.map((s) => <option key={s} value={s}>{t(`search.sort.${s}`)}</option>)}
          </select>
        </label>
      </div>
      {chips.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {chips.map((c, i) => (
            <button key={i} type="button" onClick={() => removeChip(c)} className="inline-flex h-8 items-center gap-1 rounded-full bg-blue-100 pl-3 pr-2 text-[13px] font-medium text-blue-text hover:bg-blue/20" aria-label={t('search.removeFilter', { label: c.label })}>
              {c.label}<X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
          <button type="button" onClick={() => apply({ ...readFilters(new URLSearchParams()), q: applied.q })} className="h-8 px-2 text-[13px] font-semibold text-blue hover:underline">{t('search.clearAll')}</button>
        </div>
      )}
      {result.isError ? <ErrorState message={t('search.error')} onRetry={result.refetch} /> : result.isLoading ? <ListSkeleton /> : result.data.results.length === 0 ? (
        <EmptyState title={t('search.empty')} body={t('search.emptyBody')} action={chips.length ? <Button variant="secondary" size="md" onClick={() => apply({ ...readFilters(new URLSearchParams()), q: applied.q })}>{t('search.clearFilters')}</Button> : null} />
      ) : (
        <div className={`grid gap-3 md:grid-cols-2 ${result.isFetching ? 'opacity-70' : ''}`}>
          {result.data.results.map((j) => <JobCard key={j.id} job={j} />)}
        </div>
      )}
      {result.data && <Pagination page={page} count={result.data.count} onChange={(p) => { apply(applied, p); window.scrollTo({ top: 0 }) }} />}
    </>
  )

  return (
    <>
      {user ? <PageHeader title={t('search.title')} /> : <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6"><h1 className="h1">{t('search.title')}</h1></div>}
      <PageBody className={user ? '' : 'mx-auto max-w-6xl'}>
        <form className="flex gap-2" role="search" onSubmit={(e) => { e.preventDefault(); apply({ ...applied, q }) }}>
          <label className="flex h-12 flex-1 items-center gap-2 rounded-control border border-border bg-white px-3 focus-within:border-blue focus-within:ring-2 focus-within:ring-blue">
            <Search className="h-5 w-5 text-muted" aria-hidden="true" />
            <span className="sr-only">{t('search.placeholder')}</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search.placeholder')} className="h-full w-full bg-transparent outline-none placeholder:text-muted" />
          </label>
          <Button type="submit" className="hidden sm:inline-flex">{t('search.button')}</Button>
          <Button variant="secondary" icon={SlidersHorizontal} className="lg:hidden" onClick={() => { setDraft(applied); setSheet(true) }} aria-label={activeCount ? t('search.filtersActive', { n: activeCount }) : t('search.filters')}>
            <span className="hidden sm:inline">{t('search.filters')}</span>{activeCount > 0 && <span className="rounded-full bg-blue px-1.5 text-[12px] text-white">{activeCount}</span>}
          </Button>
        </form>

        <div className="mt-5 lg:grid lg:grid-cols-[280px_1fr] lg:gap-6">
          <aside className="hidden lg:block" aria-label={t('search.filters')}>
            <div className="card sticky top-6 p-5">
              <div className="mb-4 flex items-center justify-between"><h2 className="h3">{t('search.filters')}</h2>{activeCount > 0 && <button type="button" className="text-[13px] font-semibold text-blue hover:underline" onClick={() => apply({ ...readFilters(new URLSearchParams()), q: applied.q })}>{t('search.clear')}</button>}</div>
              <FilterControls f={applied} setF={(f) => apply(f)} categories={cats.data} />
            </div>
          </aside>
          <div>{results}</div>
        </div>
      </PageBody>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title={t('search.filters')}
        footer={<><Button variant="secondary" full onClick={() => setDraft({ ...readFilters(new URLSearchParams()), q: applied.q })}>{t('search.reset')}</Button><Button full onClick={() => { apply(draft); setSheet(false) }}>{t('search.show')}</Button></>}>
        <FilterControls f={draft} setF={setDraft} categories={cats.data} />
      </BottomSheet>
    </>
  )
}
