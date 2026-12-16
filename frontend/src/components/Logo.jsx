import { Link } from 'react-router-dom'

export function Logo({ to = '/', light = false }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 rounded-lg" aria-label="JobBridge home">
      <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill={light ? '#fff' : '#0B1F3A'} />
        <path d="M14 40c6-12 30-12 36 0" stroke="#2563EB" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M20 40v8M44 40v8M32 30v18" stroke="#0D9488" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span className={light ? 'text-[18px] font-bold tracking-tight text-white' : 'text-[18px] font-bold tracking-tight text-navy'}>JobBridge</span>
    </Link>
  )
}
