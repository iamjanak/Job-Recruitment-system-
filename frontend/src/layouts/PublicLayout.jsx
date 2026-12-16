import { Link, Outlet } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { Button } from '../components/ui/Button'
import { useAuth, homeFor } from '../auth/AuthContext'
import { useT } from '../i18n/I18nProvider'
import { LanguageSwitch } from '../i18n/LanguageSwitch'

export function PublicLayout() {
  const { user } = useAuth()
  const t = useT()
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
            <LanguageSwitch compact className="hidden md:flex" />
            <Link to="/jobs" className="hidden h-11 items-center rounded-control px-3 text-[15px] font-medium text-navy hover:bg-navy/5 sm:inline-flex">{t('public.findJobs')}</Link>
            {user ? (
              <Button to={homeFor(user)} size="md">{t('public.dashboard')}</Button>
            ) : (
              <>
                <Link to="/login" className="inline-flex h-11 items-center rounded-control px-3 text-[15px] font-medium text-navy hover:bg-navy/5">{t('action.signIn')}</Link>
                <Button to="/register" size="md">{t('action.createAccount')}</Button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1"><Outlet /></main>
      <footer className="border-t border-border bg-navy text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-1">
            <Logo light />
            <p className="mt-3 text-[14px] leading-6 text-white/70">{t('footer.about')}</p>
          </div>
          <FooterCol title={t('footer.seekers')} links={[['/jobs', t('footer.browse')], ['/register', t('footer.createProfile')], ['/register', t('footer.buildCv')]]} />
          <FooterCol title={t('footer.employers')} links={[['/register?role=recruiter', t('footer.postJob')], ['/login', t('footer.recruiterSignIn')]]} />
          <div>
            <p className="text-[13px] font-semibold text-white/60">{t('footer.language')}</p>
            <LanguageSwitch compact className="mt-3" />
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-6xl px-4 py-4 text-[13px] text-white/60 sm:px-6">{t('footer.note')}</p>
        </div>
      </footer>
    </div>
  )
}

function FooterCol({ title, links }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-white/60">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map(([to, label]) => (
          <li key={label}><Link to={to} className="text-[15px] text-white/90 hover:text-white hover:underline">{label}</Link></li>
        ))}
      </ul>
    </div>
  )
}
