import clsx from 'clsx'
import { CheckCircle2, CircleDashed, FileText, Info, Sparkles } from 'lucide-react'
import { useT } from '../i18n/I18nProvider'

const LEVELS = [
  { min: 75, key: 'strong', tone: 'bg-green-100 text-green-text', bar: 'bg-green' },
  { min: 50, key: 'good', tone: 'bg-teal-100 text-teal-text', bar: 'bg-teal' },
  { min: 25, key: 'partial', tone: 'bg-amber-100 text-amber-text', bar: 'bg-amber' },
  { min: 0, key: 'low', tone: 'bg-transparent text-muted ring-1 ring-inset ring-border', bar: 'bg-muted' },
]
const levelFor = (score) => LEVELS.find((l) => score >= l.min)

/** Compact match pill: the percentage AND a word, so meaning is never carried by colour alone. */
export function MatchBadge({ match, className }) {
  const t = useT()
  if (!match) return null
  const l = levelFor(match.score)
  return (
    <span className={clsx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-semibold', l.tone, className)} title={match.reasons?.join(' · ')}>
      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
      {t('match.badge', { score: match.score, label: t(`match.${l.key}`) })}
    </span>
  )
}

/** Full explanation: what matched, what is missing and why, plus a reminder that people decide. */
export function MatchPanel({ match, audience = 'seeker', className }) {
  const t = useT()
  if (!match) return null
  const l = levelFor(match.score)
  const have = [...match.matched_skills, ...match.cv_skills]
  return (
    <div className={clsx('rounded-card-sm border border-border bg-white p-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[15px] font-semibold"><Sparkles className="h-4 w-4 text-blue" aria-hidden="true" />{t(audience === 'seeker' ? 'match.titleSeeker' : 'match.titleRecruiter')}</p>
        <span className="text-[22px] font-bold tabular-nums">{match.score}%</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-bg" aria-hidden="true"><div className={clsx('h-2 rounded-full', l.bar)} style={{ width: `${Math.max(4, match.score)}%` }} /></div>
      <p className="mt-1 text-[13px] font-medium text-muted">{t(`match.${l.key}`)}</p>
      {(have.length > 0 || match.missing_skills.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {match.matched_skills.map((s) => <span key={s} className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-caption font-semibold text-green-text"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{s}</span>)}
          {match.cv_skills.map((s) => <span key={s} className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-1 text-caption font-semibold text-teal-text" title={t('match.inCv')}><FileText className="h-3.5 w-3.5" aria-hidden="true" />{s}</span>)}
          {match.missing_skills.map((s) => <span key={s} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-caption font-semibold text-muted ring-1 ring-inset ring-border"><CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />{s}</span>)}
        </div>
      )}
      {(match.matched_role_terms?.length > 0 || match.missing_role_terms?.length > 0) && (
        <div className="mt-3">
          <p className="mb-1.5 text-[13px] font-semibold">{t('match.component.role')}</p>
          <div className="flex flex-wrap gap-1.5">
            {match.matched_role_terms.map((term) => <span key={`matched-${term}`} className="rounded-full bg-green-100 px-2.5 py-1 text-caption font-semibold text-green-text">{term}</span>)}
            {match.missing_role_terms.map((term) => <span key={`missing-${term}`} className="rounded-full px-2.5 py-1 text-caption font-semibold text-muted ring-1 ring-inset ring-border">{term}</span>)}
          </div>
        </div>
      )}
      {match.breakdown?.length > 0 && (
        <div className="mt-4">
          <h3 className="text-[13px] font-semibold text-navy">{t('match.breakdownTitle')}</h3>
          <ul className="mt-2 space-y-2">
            {match.breakdown.map((part) => (
              <li key={part.key}>
                <div className="flex items-center justify-between gap-3 text-[13px]">
                  <span>{t(`match.component.${part.key}`)}</span>
                  <span className="font-semibold tabular-nums">{part.score}% <span className="font-normal text-muted">· {part.weight}% weight</span></span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-bg" aria-hidden="true">
                  <div className="h-1.5 rounded-full bg-blue" style={{ width: `${part.score}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {match.reasons.length > 0 && <ul className="mt-3 list-disc space-y-0.5 pl-5 text-[14px] text-navy">{match.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      {match.data_issues?.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-control bg-amber-100 p-3 text-[13px] text-amber-text">
          {match.data_issues.map((issue) => <li key={issue}>{issue}</li>)}
        </ul>
      )}
      <p className="mt-3 flex items-start gap-2 text-[13px] text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t(audience === 'seeker' ? 'match.noteSeeker' : 'match.noteRecruiter')}</p>
    </div>
  )
}
