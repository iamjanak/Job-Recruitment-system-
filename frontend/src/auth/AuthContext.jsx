import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { refreshAccess, setAccessToken, setOnAuthLost } from '../api/client'
import { auth as authApi } from '../api/endpoints'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const qc = useQueryClient()

  useEffect(() => {
    setOnAuthLost(() => setUser(null))
    // Restore the session from the httpOnly refresh cookie on page load.
    refreshAccess()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setReady(true))
  }, [])

  const acceptTokens = useCallback((data) => {
    setAccessToken(data.access)
    setUser(data.user)
    return data.user
  }, [])

  const login = useCallback(async (body) => acceptTokens(await authApi.login(body)), [acceptTokens])
  const googleLogin = useCallback(async (credential) => acceptTokens(await authApi.googleLogin(credential)), [acceptTokens])
  const register = useCallback(async (body) => acceptTokens(await authApi.register(body)), [acceptTokens])
  const logout = useCallback(async () => {
    try { await authApi.logout() } finally {
      setAccessToken(null)
      setUser(null)
      qc.clear()
    }
  }, [qc])
  const refreshUser = useCallback(async () => setUser(await authApi.me()), [])

  const value = useMemo(() => ({ user, ready, login, googleLogin, register, logout, refreshUser, setUser }), [user, ready, login, googleLogin, register, logout, refreshUser])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export function homeFor(user) {
  if (!user) return '/'
  if (user.role === 'RECRUITER') return user.employer_status === 'NONE' ? '/recruiter/onboarding' : '/recruiter'
  if (user.role === 'ADMIN') return '/admin'
  return user.onboarding_complete ? '/home' : '/onboarding'
}
