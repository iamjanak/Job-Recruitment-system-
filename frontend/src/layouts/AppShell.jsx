import clsx from 'clsx'
import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Bell, LayoutGrid, LogOut } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useCounts } from '../hooks/useCounts'
import { Logo } from '../components/Logo'
import { Avatar } from '../components/ui/Avatar'
import { BottomSheet } from '../components/ui/Overlay'
import { useT } from '../i18n/I18nProvider'
import { LanguageSwitch } from '../i18n/LanguageSwitch'
import { useRealtime } from '../realtime/RealtimeProvider'
import { NAV, NOTIFICATIONS_ITEM } from './nav'

const ROLE_KEY = { JOBSEEKER: 'role.jobseeker', RECRUITER: 'role.recruiter', ADMIN: 'role.admin' }

/** Small "Live" indicator so people know updates arrive on their own. */
export function LiveStatus({ className }) {
  const { status } = useRealtime()
  const t = useT()
  const live = status === 'live'
  return (
    <span className={clsx('inline-flex items-center gap-1.5 text-[12px] font-medium', live ? 'text-green-text' : 'text-muted', className)} title={t(live ? 'live.onHint' : 'live.offHint')}>
      <span className={clsx('h-2 w-2 rounded-full', live ? 'bg-green' : 'bg-border')} aria-hidden="true" />
      {t(live ? 'live.on' : 'live.off')}
    </span>
  )
}

function CountDot({ n, className }) {
  if (!n) return null
  return <span className={clsx('min-w-[18px] rounded-full bg-red px-1 text-center text-[11px] font-bold leading-[18px] text-white', className)}>{n > 99 ? '99+' : n}</span>
}

/** Mobile: bottom navigation. Desktop (>=1024px): left sidebar. Content is mobile-first either way. */
export function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { data: counts } = useCounts()
  const t = useT()
  const items = NAV[user.role]
  const home = items[0].to

  return (
    <div className="min-h-dvh lg:flex">
      <a href="#main" className="sr-only z-50 rounded-control bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>

      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-white px-4 py-5 lg:flex" aria-label="Main navigation">
        <div className="flex items-center justify-between px-2"><Logo to={home} /><LiveStatus /></div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {[...items, NOTIFICATIONS_ITEM].map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end}
              className={({ isActive }) => clsx('flex h-11 items-center gap-3 rounded-control px-3 text-[15px] font-medium', isActive ? 'bg-blue-100 text-blue-text' : 'text-navy hover:bg-bg')}>
              <it.icon className="h-5 w-5" aria-hidden="true" />
              <span className="flex-1">{t(`nav.${it.key}`)}</span>
              <CountDot n={it.badge && counts?.[it.badge]} />
            </NavLink>
          ))}
        </nav>
        <LanguageSwitch className="mb-3 px-1" />
        <div className="flex items-center gap-3 rounded-control border border-border p-3">
          <Avatar name={user.full_name} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold">{user.full_name}</p>
            <p className="caption truncate">{t(ROLE_KEY[user.role])}</p>
          </div>
          <button type="button" onClick={async () => { await logout(); navigate('/login') }} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-bg hover:text-navy" aria-label={t('action.signOut')} title={t('action.signOut')}>
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1 pb-24 lg:pb-10">
        <main id="main" className="mx-auto w-full max-w-6xl">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 backdrop-blur safe-bottom lg:hidden" aria-label="Main navigation">
        <ul className="mx-auto flex max-w-lg">
          {items.filter((i) => !i.desktopOnly).map((it) => (
            <li key={it.to} className="flex-1">
              <NavLink to={it.to} end={it.end}
                className={({ isActive }) => clsx('relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-blue' : 'text-muted')}>
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-blue" aria-hidden="true" />}
                    <span className="relative">
                      <it.icon className="h-6 w-6" aria-hidden="true" strokeWidth={isActive ? 2.25 : 1.75} />
                      <CountDot n={it.badge && counts?.[it.badge]} className="absolute -right-3 -top-1.5" />
                    </span>
                    {t(`nav.${it.key}`)}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

export function NotificationBell() {
  const { data } = useCounts()
  const n = data?.notifications || 0
  return (
    <NavLink to="/notifications" className="relative grid h-11 w-11 place-items-center rounded-control text-navy hover:bg-navy/5" aria-label={n ? `Notifications, ${n} unread` : 'Notifications'}>
      <Bell className="h-[22px] w-[22px]" aria-hidden="true" />
      <CountDot n={n} className="absolute right-1 top-1" />
    </NavLink>
  )
}

/** Mobile only: everything that does not fit in the bottom bar, plus language and sign-out. */
export function MoreMenu() {
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const { data: counts } = useCounts()
  const navigate = useNavigate()
  const t = useT()
  const items = [...NAV[user.role], NOTIFICATIONS_ITEM]
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-control text-navy hover:bg-navy/5" aria-label={t('nav.more')}>
        <LayoutGrid className="h-[22px] w-[22px]" aria-hidden="true" />
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={t('nav.more')}>
        <ul className="grid grid-cols-3 gap-2">
          {items.map((it) => (
            <li key={it.to}>
              <NavLink to={it.to} end={it.end} onClick={() => setOpen(false)}
                className={({ isActive }) => clsx('relative flex h-20 flex-col items-center justify-center gap-1.5 rounded-control border text-center text-[12px] font-medium', isActive ? 'border-blue bg-blue-100 text-blue-text' : 'border-border text-navy')}>
                <it.icon className="h-6 w-6" aria-hidden="true" />
                {t(`nav.${it.key}`)}
                <CountDot n={it.badge && counts?.[it.badge]} className="absolute right-2 top-2" />
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex items-center justify-between gap-3">
          <LanguageSwitch />
          <LiveStatus />
        </div>
        <button type="button" onClick={async () => { setOpen(false); await logout(); navigate('/login') }} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-control border border-border text-[15px] font-semibold text-red-text">
          <LogOut className="h-5 w-5" aria-hidden="true" />{t('action.signOut')}
        </button>
      </BottomSheet>
    </>
  )
}
