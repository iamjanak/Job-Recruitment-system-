import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { MoreMenu, NotificationBell } from './AppShell'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useAuth } from '../auth/AuthContext'
import { useT } from '../i18n/I18nProvider'

/**
 * Mobile: a sticky top app bar (back button, title, action icon).
 * Desktop: the same content as a page heading row.
 */
export function PageHeader({ title, subtitle, back, actions, hideBell }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const t = useT()
  useDocumentTitle(title)
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:backdrop-blur-none">
      <div className="flex min-h-14 items-center gap-1 px-2 py-1.5 sm:px-4 lg:min-h-0 lg:px-8 lg:pb-2 lg:pt-8">
        {back && (
          <button type="button" onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))} className="grid h-11 w-11 shrink-0 place-items-center rounded-control hover:bg-navy/5" aria-label={t('action.back')}>
            <ArrowLeft className="h-[22px] w-[22px]" aria-hidden="true" />
          </button>
        )}
        <div className={back ? 'min-w-0 flex-1' : 'min-w-0 flex-1 pl-2 lg:pl-0'}>
          <h1 className="truncate text-[18px] font-bold leading-6 lg:text-h1 lg:leading-8">{title}</h1>
          {subtitle && <p className="caption truncate lg:text-[14px]">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {actions}
          {user && !hideBell && <span className="lg:hidden"><NotificationBell /></span>}
          {user && <span className="lg:hidden"><MoreMenu /></span>}
        </div>
      </div>
    </header>
  )
}

export function PageBody({ children, className = '' }) {
  return <div className={`px-4 py-4 sm:px-6 lg:px-8 lg:py-4 ${className}`}>{children}</div>
}
