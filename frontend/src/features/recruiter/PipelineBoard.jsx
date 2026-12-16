import clsx from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Columns3, List } from 'lucide-react'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { StatusBadge, STATUS_META } from '../../components/ui/Badge'
import { EmptyState } from '../../components/ui/Feedback'
import { Avatar } from '../../components/ui/Avatar'
import { MatchBadge } from '../../components/Match'
import { formatDate, timeAgo } from '../../lib/format'
import { useT } from '../../i18n/I18nProvider'
import { ALL_MOVES, MoveStageModal } from './MoveStage'

function CandidateCard({ a, onMove, showJob }) {
  const t = useT()
  return (
    <div className="rounded-card-sm border border-border bg-white p-3 shadow-card">
      <Link to={`/recruiter/applications/${a.id}`} className="flex items-start gap-2.5 hover:text-blue">
        <Avatar name={a.applicant_name} size={36} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[14px] font-semibold"><span className="truncate">{a.applicant_name}</span>{!a.seen_by_recruiter && <span className="h-2 w-2 shrink-0 rounded-full bg-teal" aria-label={t('pipeline.unopened')} />}</p>
          <p className="caption truncate">{showJob ? a.vacancy_title : (a.headline || t('pipeline.yearsExp', { n: a.years_experience }))}</p>
        </div>
      </Link>
      {a.match && <MatchBadge match={a.match} className="mt-2" />}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="caption">{timeAgo(a.last_status_at)}</span>
        {a.allowed_moves.length > 0 && <button type="button" onClick={() => onMove(a)} className="rounded-lg px-2 py-1 text-[13px] font-semibold text-blue hover:bg-blue-100">{t('pipeline.move')}</button>}
      </div>
    </div>
  )
}

/**
 * Kanban board + list view for candidates grouped by stage.
 * Used per job (JobManagePage) and across all jobs (central pipeline).
 * Sorting by match is a view option only; stages change only when a recruiter moves someone.
 */
export function PipelineBoard({ data, showJob = false, title, toolbar }) {
  const t = useT()
  const [view, setView] = useState('board')
  const [moving, setMoving] = useState(null)
  const [selected, setSelected] = useState([])
  const [bulkOpen, setBulkOpen] = useState(false)
  const total = data.columns.reduce((n, c) => n + c.count, 0)
  const columns = data.columns.filter((c) => c.status !== 'WITHDRAWN' || c.count > 0)
  const all = data.columns.flatMap((c) => c.applications)
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  return (
    <section aria-labelledby="pipeline-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="pipeline-title" className="h2">{title || t('pipeline.candidates')} <span className="text-muted">({total})</span></h2>
        <div className="flex flex-wrap items-center gap-2">
          {toolbar}
          <div className="flex rounded-control border border-border bg-white p-1" role="group" aria-label={t('pipeline.view')}>
            <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')} className={clsx('flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium', view === 'board' ? 'bg-navy text-white' : 'text-navy')}><Columns3 className="h-4 w-4" aria-hidden="true" />{t('pipeline.board')}</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')} className={clsx('flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium', view === 'list' ? 'bg-navy text-white' : 'text-navy')}><List className="h-4 w-4" aria-hidden="true" />{t('pipeline.list')}</button>
          </div>
        </div>
      </div>
      {total === 0 ? <Card><EmptyState title={t('pipeline.emptyTitle')} body={t('pipeline.emptyBody')} /></Card> : view === 'board' ? (
        <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {columns.map((c) => (
            <div key={c.status} className="w-[260px] shrink-0 snap-start rounded-card bg-bg/60 p-2 ring-1 ring-border lg:w-[240px]">
              <div className="flex items-center gap-2 px-1.5 py-2">
                <span className={clsx('h-2.5 w-2.5 rounded-full', STATUS_META[c.status].dot)} aria-hidden="true" />
                <h3 className="flex-1 text-[14px] font-semibold">{t(`status.${c.status}`)}</h3>
                <span className="rounded-full bg-white px-2 text-[12px] font-semibold tabular-nums text-muted ring-1 ring-border">{c.count}</span>
              </div>
              <div className="space-y-2">
                {c.applications.length ? c.applications.map((a) => <CandidateCard key={a.id} a={a} onMove={setMoving} showJob={showJob} />) : <p className="caption px-2 py-4 text-center">{t('pipeline.nobody')}</p>}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Card padded={false}>
          {selected.length > 0 && (
            <div className="flex items-center justify-between gap-3 border-b border-border bg-blue-100/50 px-4 py-2.5">
              <span className="text-[14px] font-medium">{t('pipeline.selected', { n: selected.length })}</span>
              <Button size="sm" onClick={() => setBulkOpen(true)}>{t('pipeline.moveSelected')}</Button>
            </div>
          )}
          <ul className="divide-y divide-border">
            {all.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <input type="checkbox" className="h-5 w-5 accent-blue" checked={selected.includes(a.id)} onChange={() => toggle(a.id)} aria-label={t('pipeline.select', { name: a.applicant_name })} disabled={!a.allowed_moves.length} />
                <Link to={`/recruiter/applications/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-blue">
                  <Avatar name={a.applicant_name} size={36} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{a.applicant_name}</span><span className="caption block truncate">{showJob ? `${a.vacancy_title} · ` : ''}{t('pipeline.applied', { date: formatDate(a.submitted_at) })}</span></span>
                </Link>
                {a.match && <MatchBadge match={a.match} className="hidden sm:inline-flex" />}
                <StatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {moving && <MoveStageModal open onClose={() => setMoving(null)} applicationIds={[moving.id]} allowedMoves={moving.allowed_moves} title={t('pipeline.moveName', { name: moving.applicant_name })} />}
      {bulkOpen && <MoveStageModal open onClose={() => { setBulkOpen(false); setSelected([]) }} applicationIds={selected} allowedMoves={ALL_MOVES} />}
    </section>
  )
}

/** "Sort: recent / best match" toggle. Sorting never changes anyone's stage. */
export function SortToggle({ value, onChange }) {
  const t = useT()
  return (
    <div className="flex rounded-control border border-border bg-white p-1" role="group" aria-label={t('pipeline.sortBy')}>
      {['recent', 'match'].map((v) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={clsx('h-9 rounded-lg px-3 text-[13px] font-medium', value === v ? 'bg-navy text-white' : 'text-navy')}>{t(`pipeline.sort.${v}`)}</button>
      ))}
    </div>
  )
}
