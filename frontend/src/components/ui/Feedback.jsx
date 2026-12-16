import clsx from 'clsx'
import { AlertTriangle, ChevronLeft, ChevronRight, RotateCw } from 'lucide-react'
import { Button } from './Button'

/** Simple line illustration: a document with a magnifier, tinted with the token colours. */
function Illustration({ kind = 'search' }) {
  return (
    <svg width="120" height="96" viewBox="0 0 120 96" fill="none" aria-hidden="true">
      <rect x="22" y="10" width="60" height="76" rx="10" fill="#fff" stroke="var(--jb-border)" strokeWidth="2" />
      <rect x="32" y="24" width="32" height="6" rx="3" fill="var(--jb-blue-100)" />
      <rect x="32" y="38" width="40" height="5" rx="2.5" fill="var(--jb-border)" />
      <rect x="32" y="49" width="28" height="5" rx="2.5" fill="var(--jb-border)" />
      <rect x="32" y="60" width="36" height="5" rx="2.5" fill="var(--jb-border)" />
      {kind === 'search' ? (
        <>
          <circle cx="82" cy="58" r="15" fill="var(--jb-teal-100)" stroke="var(--jb-teal)" strokeWidth="3" />
          <path d="M93 69l10 10" stroke="var(--jb-teal)" strokeWidth="4" strokeLinecap="round" />
        </>
      ) : kind === 'chat' ? (
        <path d="M70 46h30a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H86l-9 8v-8h-7a8 8 0 0 1-8-8V54a8 8 0 0 1 8-8z" fill="var(--jb-blue-100)" stroke="var(--jb-blue)" strokeWidth="2.5" />
      ) : (
        <>
          <circle cx="86" cy="62" r="16" fill="var(--jb-green-100)" stroke="var(--jb-green)" strokeWidth="2.5" />
          <path d="M79 62l5 5 9-10" stroke="var(--jb-green)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  )
}

export function EmptyState({ title, body, action, illustration = 'search', className }) {
  return (
    <div className={clsx('flex flex-col items-center px-6 py-10 text-center', className)}>
      <Illustration kind={illustration} />
      <h3 className="h3 mt-4">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-[14px] text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ message = 'This page could not load.', onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-red-100 text-red"><AlertTriangle className="h-6 w-6" aria-hidden="true" /></span>
      <h3 className="h3 mt-3">Something went wrong</h3>
      <p className="mt-1 max-w-sm text-[14px] text-muted">{message}</p>
      {onRetry && <Button variant="secondary" size="md" icon={RotateCw} className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function Skeleton({ className }) {
  return <div className={clsx('skeleton', className)} aria-hidden="true" />
}

export function CardSkeleton({ lines = 3 }) {
  return (
    <div className="card p-4 sm:p-5" aria-hidden="true">
      <div className="flex gap-3">
        <Skeleton className="h-12 w-12 rounded-control" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <div className="mt-4 space-y-2">{Array.from({ length: lines - 1 }).map((_, i) => <Skeleton key={i} className="h-3 w-full" />)}</div>
    </div>
  )
}

export function ListSkeleton({ count = 4 }) {
  return (
    <div className="grid gap-3" role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => <CardSkeleton key={i} />)}
    </div>
  )
}

export function Pagination({ page, count, pageSize = 20, onChange }) {
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (pages <= 1) return null
  return (
    <nav className="mt-6 flex items-center justify-between gap-3" aria-label="Pagination">
      <Button variant="secondary" size="md" icon={ChevronLeft} disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
      <p className="text-[14px] text-muted" aria-live="polite">Page <span className="font-semibold text-navy">{page}</span> of {pages}</p>
      <Button variant="secondary" size="md" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </Button>
    </nav>
  )
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={clsx('no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0', className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={clsx(
            'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-medium',
            value === t.value ? 'border-navy bg-navy text-white' : 'border-border bg-white text-navy hover:border-navy/40',
          )}
        >
          {t.label}
          {t.count != null && <span className={clsx('rounded-full px-1.5 text-[12px] tabular-nums', value === t.value ? 'bg-white/20' : 'bg-bg text-muted')}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}
