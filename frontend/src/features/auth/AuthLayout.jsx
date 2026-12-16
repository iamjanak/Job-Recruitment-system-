import { Logo } from '../../components/Logo'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export function AuthLayout({ title, subtitle, children, footer }) {
  useDocumentTitle(title)
  return (
    <div className="flex min-h-dvh flex-col bg-white lg:flex-row">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy p-10 text-white lg:flex lg:w-[44%]">
        <Logo light />
        <div className="relative z-10 max-w-md">
          <p className="text-[28px] font-bold leading-9">Know where every application stands.</p>
          <p className="mt-3 text-[16px] leading-6 text-white/75">Every status change is recorded with a date and a note, so candidates are never left guessing and recruiters keep one clear pipeline.</p>
          <ul className="mt-8 space-y-3 text-[15px] text-white/90">
            {['Search verified jobs with real filters', 'Apply with your saved CV in one step', 'Message the recruiter about your application'].map((t) => (
              <li key={t} className="flex items-center gap-3"><span className="h-2 w-2 rounded-full bg-teal" aria-hidden="true" />{t}</li>
            ))}
          </ul>
        </div>
        <svg className="absolute -bottom-24 -right-24 opacity-20" width="420" height="420" viewBox="0 0 64 64" aria-hidden="true">
          <path d="M10 44c8-18 36-18 44 0" stroke="#2563EB" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M18 44v10M46 44v10M32 32v22" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <p className="relative z-10 text-[13px] text-white/60">JobBridge, job hiring management system</p>
      </aside>
      <main id="main" className="flex flex-1 flex-col px-5 py-6 sm:px-8">
        <div className="lg:hidden"><Logo /></div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-8">
          <h1 className="h1">{title}</h1>
          {subtitle && <p className="mt-1 text-[15px] text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-[14px] text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
