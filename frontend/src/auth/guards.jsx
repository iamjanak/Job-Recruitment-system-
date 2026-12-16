import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth, homeFor } from './AuthContext'
import { FullPageSpinner } from '../components/ui/Spinner'

/** Client-side guard for navigation only. The API enforces the same rules on every request. */
export function RequireRole({ roles }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <FullPageSpinner />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />
  return <Outlet />
}

export function GuestOnly() {
  const { user, ready } = useAuth()
  if (!ready) return <FullPageSpinner />
  if (user) return <Navigate to={homeFor(user)} replace />
  return <Outlet />
}
