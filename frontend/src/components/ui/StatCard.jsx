import clsx from 'clsx'
import { TrendingDown, TrendingUp } from 'lucide-react'

/** Label (muted 14), number (navy bold 32/40), optional delta line (green up / red down). */
export function StatCard({ label, value, delta, deltaLabel, icon: Icon, className }) {
  const up = delta > 0
  return (
    <div className={clsx('rounded-card border border-border bg-white p-4 shadow-card sm:p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[14px] text-muted">{label}</p>
        {Icon && <Icon className="h-5 w-5 text-muted" aria-hidden="true" />}
      </div>
      <p className="stat mt-1">{value ?? '–'}</p>
      {delta != null && delta !== 0 && (
        <p className={clsx('mt-1 flex items-center gap-1 text-[14px] font-medium', up ? 'text-green-text' : 'text-red-text')}>
          {up ? <TrendingUp className="h-4 w-4" aria-hidden="true" /> : <TrendingDown className="h-4 w-4" aria-hidden="true" />}
          {up ? '+' : ''}{delta} {deltaLabel}
        </p>
      )}
      {(delta === 0 || (delta == null && deltaLabel)) && <p className="mt-1 text-[14px] text-muted">{delta === 0 ? `No change ${deltaLabel}` : deltaLabel}</p>}
    </div>
  )
}
