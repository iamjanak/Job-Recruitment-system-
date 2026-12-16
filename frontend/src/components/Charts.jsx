import { useState } from 'react'
import { useI18n } from '../i18n/I18nProvider'

/**
 * Small dependency-free SVG charts for the analytics pages.
 * One series only (blue), thin bars with rounded tops, quiet axes, a hover/focus tooltip,
 * and every chart has a table view on the page for screen readers and exact numbers.
 */
export function BarSeries({ data, height = 180, label }) {
  const { lang } = useI18n()
  const [hover, setHover] = useState(null)
  if (!data?.length) return null
  const max = Math.max(1, ...data.map((d) => d.count))
  const n = data.length
  const W = 640, H = height, padL = 28, padR = 24, padB = 22, padT = 10
  const plotW = W - padL - padR, plotH = H - padB - padT
  const slot = plotW / n
  const bw = Math.max(2, Math.min(18, slot - 2))
  const ticks = [0, Math.ceil(max / 2), max]
  const fmt = (iso) => new Date(iso).toLocaleDateString(lang === 'ne' ? 'ne-NP' : 'en-GB', { day: 'numeric', month: 'short' })
  const every = Math.ceil(n / 6)
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
        {ticks.map((tv) => {
          const y = padT + plotH - (tv / max) * plotH
          return (
            <g key={tv}>
              <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="var(--color-border)" strokeWidth="1" />
              <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">{tv}</text>
            </g>
          )
        })}
        {data.map((d, i) => {
          const h = (d.count / max) * plotH
          const x = padL + i * slot + (slot - bw) / 2
          const y = padT + plotH - h
          const r = Math.min(4, bw / 2, h)
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={padL + i * slot} y={padT} width={slot} height={plotH} fill="transparent" />
              {h > 0 && <path d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${y + h} Z`} fill={hover === i ? 'var(--color-navy)' : 'var(--color-blue)'} />}
              {i % every === 0 && <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--color-muted)">{fmt(d.date)}</text>}
            </g>
          )
        })}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 rounded-lg bg-navy px-2.5 py-1.5 text-[12px] text-white shadow-lg" style={{ left: `${((padL + hover * slot + slot / 2) / W) * 100}%`, transform: 'translateX(-50%)' }}>
          <span className="font-semibold tabular-nums">{data[hover].count}</span> · {fmt(data[hover].date)}
        </div>
      )}
    </div>
  )
}

/** Horizontal bars (funnel, top lists). Value text stays in the text colour; the bar carries the size. */
export function HBars({ rows, valueKey = 'count', labelKey = 'label', suffix }) {
  const max = Math.max(1, ...rows.map((r) => r[valueKey]))
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r[labelKey]} className="grid grid-cols-[minmax(90px,150px)_1fr_auto] items-center gap-3 text-[14px]">
          <span className="truncate">{r[labelKey]}</span>
          <span className="h-2.5 rounded-full bg-bg" aria-hidden="true">
            <span className="block h-2.5 rounded-full bg-blue" style={{ width: `${r[valueKey] ? Math.max(2, (100 * r[valueKey]) / max) : 0}%` }} />
          </span>
          <span className="min-w-[3ch] text-right font-semibold tabular-nums">{r[valueKey]}{suffix ? suffix(r) : ''}</span>
        </li>
      ))}
    </ul>
  )
}

export function PeriodPicker({ value, onChange }) {
  const { t } = useI18n()
  return (
    <div className="flex rounded-control border border-border bg-white p-1" role="group" aria-label={t('analytics.period')}>
      {['7', '30', '90', '365', 'all'].map((p) => (
        <button key={p} type="button" aria-pressed={value === p} onClick={() => onChange(p)} className={`h-9 rounded-lg px-3 text-[13px] font-medium ${value === p ? 'bg-navy text-white' : 'text-navy hover:bg-bg'}`}>{t(`analytics.p.${p}`)}</button>
      ))}
    </div>
  )
}

export function Kpi({ label, value, hint }) {
  return (
    <div className="card p-4">
      <p className="caption">{label}</p>
      <p className="mt-1 text-[26px] font-bold tabular-nums leading-8 text-navy">{value}</p>
      {hint && <p className="caption mt-1">{hint}</p>}
    </div>
  )
}
