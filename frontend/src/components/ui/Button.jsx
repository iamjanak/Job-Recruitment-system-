import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { Spinner } from './Spinner'

const variants = {
  primary: 'bg-blue text-white hover:bg-blue-hover active:bg-blue-hover disabled:bg-blue/50',
  secondary: 'bg-white text-navy border border-border hover:bg-subtle active:bg-bg disabled:text-muted',
  ghost: 'bg-transparent text-navy hover:bg-navy/5 active:bg-navy/10 disabled:text-muted',
  destructive: 'bg-red text-white hover:bg-red-text active:bg-red-text disabled:bg-red/50',
  link: 'bg-transparent text-blue hover:underline px-0 h-auto',
}
const sizes = {
  lg: 'h-12 px-5 text-[15px]',
  md: 'h-11 px-4 text-[14px]',
  sm: 'h-9 px-3 text-[13px]',
  icon: 'h-11 w-11 p-0',
}

/** Primary / Secondary / Ghost / Destructive. 48px tall by default, loading state keeps width and disables. */
export function Button({ variant = 'primary', size = 'lg', loading = false, disabled, className, children, icon: Icon, to, href, full, ...rest }) {
  const cls = clsx(
    'inline-flex select-none items-center justify-center gap-2 rounded-control font-semibold transition-colors',
    'disabled:cursor-not-allowed',
    variants[variant],
    variant !== 'link' && sizes[size],
    full && 'w-full',
    className,
  )
  const content = (
    <>
      {loading ? <Spinner className="h-4 w-4" label="Working" /> : Icon ? <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> : null}
      {children}
    </>
  )
  if (to) return <Link to={to} className={cls} {...rest}>{content}</Link>
  if (href) return <a href={href} className={cls} {...rest}>{content}</a>
  return (
    <button type="button" className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {content}
    </button>
  )
}

export function IconButton({ label, icon: Icon, className, badge, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} className={clsx('relative inline-grid h-11 w-11 place-items-center rounded-control text-navy hover:bg-navy/5', className)} {...rest}>
      <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
      {badge ? (
        <span className="absolute right-1.5 top-1.5 min-w-[18px] rounded-full bg-red px-1 text-center text-[11px] font-bold leading-[18px] text-white">
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </button>
  )
}
