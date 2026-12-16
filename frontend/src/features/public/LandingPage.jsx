import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  BadgeCheck, BarChart3, BellRing, Columns3, FileText, Globe2, MapPin, MessageSquare, Plus, Scale, Search, Sparkles, Video,
} from 'lucide-react'
import { jobs } from '../../api/endpoints'
import { Button } from '../../components/ui/Button'
import { JobCard } from '../../components/JobCard'
import { ListSkeleton, EmptyState } from '../../components/ui/Feedback'
import { StageRail } from '../../components/ApplicationProgress'
import { StatusBadge } from '../../components/ui/Badge'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useT } from '../../i18n/I18nProvider'

/** Example tracker used in the hero. Labelled as an example on screen; it is not real data. */
function TrackerExample() {
  const t = useT()
  const stages = [['SUBMITTED', 42], ['UNDER_REVIEW', 18], ['SHORTLISTED', 5], ['INTERVIEW', 2]]
  return (
    <figure className="relative">
      <div className="card p-5 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="h3">{t('landing.example.job')}</p>
            <p className="caption mt-0.5">{t('landing.example.label')}</p>
          </div>
          <StatusBadge status="SHORTLISTED" />
        </div>
        <div className="mt-4"><StageRail status="SHORTLISTED" /></div>
        <div className="mt-5 rounded-card-sm bg-bg p-4">
          <p className="flex items-center gap-2 text-[14px] font-semibold text-navy"><BellRing className="h-4 w-4 text-teal" aria-hidden="true" />{t('landing.example.notice')}</p>
          <ul className="mt-3 space-y-2" aria-label={t('landing.example.funnel')}>
            {stages.map(([s, n]) => (
              <li key={s} className="grid grid-cols-[96px_1fr_28px] items-center gap-2 text-[13px]">
                <span className="truncate text-muted">{t(`status.${s}`)}</span>
                <span className="h-2 rounded-full bg-white" aria-hidden="true"><span className={`block h-2 rounded-full ${s === 'SHORTLISTED' ? 'bg-blue' : 'bg-blue/30'}`} style={{ width: `${(100 * n) / 42}%` }} /></span>
                <span className="text-right font-semibold tabular-nums">{n}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-card-sm border border-border p-3">
          <span className="grid h-9 w-9 place-items-center rounded-control bg-amber-100 text-amber-text"><Video className="h-4 w-4" aria-hidden="true" /></span>
          <p className="min-w-0 flex-1 text-[13px]"><span className="block font-semibold">{t('landing.example.interview')}</span><span className="text-muted">{t('landing.example.interviewWhen')}</span></p>
        </div>
      </div>
      <figcaption className="sr-only">{t('landing.example.caption')}</figcaption>
    </figure>
  )
}

function Feature({ icon: Icon, title, body, tone = 'blue' }) {
  const tones = { blue: 'bg-blue-100 text-blue', teal: 'bg-teal-100 text-teal-text', amber: 'bg-amber-100 text-amber-text' }
  return (
    <div className="flex gap-4">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-control ${tones[tone]}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div><h3 className="h3">{title}</h3><p className="mt-1 text-[15px] leading-6 text-muted">{body}</p></div>
    </div>
  )
}

function Faq({ q, a }) {
  return (
    <details className="group border-b border-border py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-navy">
        {q}<Plus className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-45" aria-hidden="true" />
      </summary>
      <p className="mt-2 max-w-3xl text-[15px] leading-6 text-muted">{a}</p>
    </details>
  )
}

export default function LandingPage() {
  const t = useT()
  useDocumentTitle(t('landing.docTitle'))
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [city, setCity] = useState('')
  const latest = useQuery({ queryKey: ['jobs', { page_size: 6 }], queryFn: () => jobs.list({ page_size: 6 }) })
  const cats = useQuery({ queryKey: ['categories'], queryFn: jobs.categories })
  const stats = useQuery({ queryKey: ['public-stats'], queryFn: jobs.publicStats, staleTime: 60_000 })

  const search = (e) => {
    e.preventDefault()
    const p = new URLSearchParams()
    if (q.trim()) p.set('q', q.trim())
    if (city.trim()) p.set('city', city.trim())
    navigate(`/jobs?${p}`)
  }
  const s = stats.data
  const numbers = s ? [['live_jobs', s.live_jobs], ['verified_employers', s.verified_employers], ['cities', s.cities], ['categories', s.categories]].filter(([, n]) => n > 0) : []

  return (
    <>
      {/* Hero */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-12 pt-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pb-20 lg:pt-16">
          <div>
            <h1 className="text-[34px] font-bold leading-[42px] tracking-tight text-navy sm:text-[48px] sm:leading-[56px]">{t('landing.heroTitle')}</h1>
            <p className="mt-4 max-w-xl text-[17px] leading-7 text-muted">{t('landing.heroBody')}</p>
            <form onSubmit={search} className="mt-7 flex flex-col gap-2 rounded-card border border-border bg-white p-2 shadow-card sm:flex-row" role="search">
              <label className="flex h-12 flex-1 items-center gap-2 rounded-control px-3 focus-within:ring-2 focus-within:ring-blue">
                <Search className="h-5 w-5 text-muted" aria-hidden="true" />
                <span className="sr-only">{t('landing.searchWhat')}</span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('landing.searchWhat')} className="h-full w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
              </label>
              <label className="flex h-12 items-center gap-2 rounded-control px-3 focus-within:ring-2 focus-within:ring-blue sm:w-44 sm:rounded-none sm:border-l sm:border-border">
                <MapPin className="h-5 w-5 text-muted" aria-hidden="true" />
                <span className="sr-only">{t('landing.searchWhere')}</span>
                <input value={city} onChange={(e) => setCity(e.target.value)} placeholder={t('landing.searchWhere')} className="h-full w-full bg-transparent text-[15px] outline-none placeholder:text-muted" />
              </label>
              <Button type="submit" className="sm:w-auto">{t('landing.searchBtn')}</Button>
            </form>
            <p className="mt-4 text-[14px] text-muted">{t('landing.hiring')} <Link to="/register?role=recruiter" className="font-semibold text-blue hover:underline">{t('landing.postJob')}</Link></p>
          </div>
          <TrackerExample />
        </div>
      </section>

      {/* Live numbers (only real counts, hidden when zero) */}
      {numbers.length > 0 && (
        <section className="border-y border-border bg-white">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-4">
            {numbers.map(([k, n]) => (
              <div key={k}><dt className="text-[14px] text-muted">{t(`landing.stat.${k}`)}</dt><dd className="text-[28px] font-bold tabular-nums text-navy">{n.toLocaleString()}</dd></div>
            ))}
          </dl>
        </section>
      )}

      {/* For jobseekers */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="text-[26px] font-bold leading-8 text-navy sm:text-[32px] sm:leading-10">{t('landing.seekers.title')}</h2>
          <p className="mt-3 text-[16px] leading-7 text-muted">{t('landing.seekers.body')}</p>
        </div>
        <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
          <Feature icon={BellRing} title={t('landing.f.live.title')} body={t('landing.f.live.body')} />
          <Feature icon={Sparkles} title={t('landing.f.match.title')} body={t('landing.f.match.body')} tone="teal" />
          <Feature icon={FileText} title={t('landing.f.cv.title')} body={t('landing.f.cv.body')} />
          <Feature icon={Video} title={t('landing.f.interview.title')} body={t('landing.f.interview.body')} tone="amber" />
          <Feature icon={MessageSquare} title={t('landing.f.messages.title')} body={t('landing.f.messages.body')} tone="teal" />
          <Feature icon={Globe2} title={t('landing.f.lang.title')} body={t('landing.f.lang.body')} />
        </div>
      </section>

      {/* How it works: a real sequence, so it is numbered */}
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <h2 className="text-[26px] font-bold leading-8 text-navy sm:text-[32px] sm:leading-10">{t('landing.how.title')}</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <li key={n} className="relative rounded-card border border-border p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-[15px] font-bold text-white">{n}</span>
                <h3 className="h3 mt-4">{t(`landing.how.${n}.title`)}</h3>
                <p className="mt-1 text-[14px] leading-6 text-muted">{t(`landing.how.${n}.body`)}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button to="/register">{t('landing.how.cta')}</Button>
            <Button variant="secondary" to="/jobs">{t('landing.browse')}</Button>
          </div>
        </div>
      </section>

      {/* Categories */}
      {cats.data?.some((c) => c.open_jobs > 0) && (
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <h2 className="h2">{t('landing.categories')}</h2>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {cats.data.filter((c) => c.open_jobs > 0).map((c) => (
              <Link key={c.slug} to={`/jobs?category=${c.slug}`} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-border bg-white px-4 text-[14px] font-medium hover:border-blue hover:text-blue">
                {c.name}<span className="text-muted">{c.open_jobs}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Latest jobs */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex items-end justify-between">
          <h2 className="h2">{t('landing.latest')}</h2>
          <Link to="/jobs" className="text-[14px] font-semibold text-blue hover:underline">{t('landing.seeAll')}</Link>
        </div>
        <div className="mt-4">
          {latest.isLoading ? <ListSkeleton count={3} /> : latest.data?.results.length ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{latest.data.results.map((j) => <JobCard key={j.id} job={j} />)}</div>
          ) : (
            <EmptyState title={t('landing.noJobs')} body={t('landing.noJobsBody')} />
          )}
        </div>
      </section>

      {/* For employers */}
      <section className="bg-navy text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:py-20">
          <div>
            <h2 className="text-[26px] font-bold leading-8 sm:text-[32px] sm:leading-10">{t('landing.employers.title')}</h2>
            <p className="mt-3 text-[16px] leading-7 text-white/75">{t('landing.employers.body')}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button to="/register?role=recruiter" className="bg-white text-navy hover:bg-white/90">{t('landing.employers.cta')}</Button>
              <Button variant="ghost" to="/login" className="text-white hover:bg-white/10">{t('landing.employers.signIn')}</Button>
            </div>
          </div>
          <ul className="grid gap-6 sm:grid-cols-2">
            {[[Columns3, 'pipeline'], [BarChart3, 'analytics'], [Video, 'interviews'], [BadgeCheck, 'verified']].map(([Icon, k]) => (
              <li key={k} className="rounded-card bg-white/5 p-5 ring-1 ring-white/10">
                <Icon className="h-6 w-6 text-teal-100" aria-hidden="true" />
                <h3 className="mt-3 text-[17px] font-semibold">{t(`landing.employers.${k}.title`)}</h3>
                <p className="mt-1 text-[14px] leading-6 text-white/70">{t(`landing.employers.${k}.body`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Fairness */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:gap-12">
          <span className="grid h-14 w-14 place-items-center rounded-card bg-teal-100 text-teal-text"><Scale className="h-7 w-7" aria-hidden="true" /></span>
          <div>
            <h2 className="text-[26px] font-bold leading-8 text-navy sm:text-[32px] sm:leading-10">{t('landing.fair.title')}</h2>
            <ul className="mt-5 grid gap-4 text-[15px] leading-6 md:grid-cols-3">
              {[1, 2, 3].map((n) => <li key={n} className="border-l-2 border-teal pl-4"><span className="font-semibold text-navy">{t(`landing.fair.${n}.title`)}</span><span className="mt-1 block text-muted">{t(`landing.fair.${n}.body`)}</span></li>)}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-white">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:py-20">
          <h2 className="text-[26px] font-bold leading-8 text-navy sm:text-[32px] sm:leading-10">{t('landing.faq.title')}</h2>
          <div className="mt-6 border-t border-border">
            {[1, 2, 3, 4, 5, 6].map((n) => <Faq key={n} q={t(`landing.faq.${n}.q`)} a={t(`landing.faq.${n}.a`)} />)}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col items-start gap-5 rounded-card bg-blue p-8 text-white sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[24px] font-bold leading-8 sm:text-[28px]">{t('landing.final.title')}</h2>
            <p className="mt-2 max-w-xl text-white/85">{t('landing.final.body')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button to="/register" className="bg-white text-blue hover:bg-white/90">{t('landing.final.cta')}</Button>
            <Button variant="ghost" to="/jobs" className="text-white hover:bg-white/10">{t('landing.browse')}</Button>
          </div>
        </div>
      </section>
    </>
  )
}
