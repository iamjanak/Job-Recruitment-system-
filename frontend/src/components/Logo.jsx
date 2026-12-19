import { Link } from 'react-router-dom'

export function Logo({ to = '/', light = false }) {
  return (
    <Link to={to} className="inline-flex items-center rounded-lg" aria-label="TALORA home">
      <img
        src="/talora-logo.png"
        alt="TALORA"
        className={light ? 'h-10 w-auto max-w-[180px] drop-shadow-[0_1px_0_rgba(255,255,255,0.35)] sm:h-11' : 'h-10 w-auto max-w-[180px] sm:h-11'}
      />
    </Link>
  )
}
