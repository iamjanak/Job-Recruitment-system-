import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { AuthLayout } from './AuthLayout'
import { Input, FormError } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { useAuth, homeFor } from '../../auth/AuthContext'
import { parseError } from '../../api/client'

export default function LoginPage() {
  const { login, googleLogin } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [googleReady, setGoogleReady] = useState(false)
  const googleButtonRef = useRef(null)
  const googleInitialized = useRef(false)
  const googleConfigured = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID)

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
    if (!clientId) return undefined
    const existing = document.getElementById('google-identity')
    const initialize = () => {
      if (googleInitialized.current || !window.google?.accounts?.id || !googleButtonRef.current) return
      googleInitialized.current = true
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          setBusy(true)
          setFormError('')
          try {
            const user = await googleLogin(response.credential)
            navigate(homeFor(user), { replace: true })
          } catch (error) {
            const parsed = parseError(error)
            setFormError(parsed.message || 'Google sign-in failed.')
          } finally {
            setBusy(false)
          }
        },
      })
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        width: Math.min(400, Math.floor(googleButtonRef.current.getBoundingClientRect().width)),
        text: 'continue_with',
        shape: 'rectangular',
      })
      setGoogleReady(true)
    }
    if (existing) {
      existing.addEventListener('load', initialize, { once: true })
      if (window.google?.accounts?.id) initialize()
      return () => existing.removeEventListener('load', initialize)
    }
    const script = document.createElement('script')
    script.id = 'google-identity'
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = initialize
    document.head.appendChild(script)
    return () => {}
  }, [googleLogin, navigate])

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.'
    if (!form.password) errs.password = 'Enter your password.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      const user = await login(form)
      const next = params.get('next')
      navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(user), { replace: true })
    } catch (err) {
      const p = parseError(err)
      setFormError(p.message)
      setErrors(p.fields)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Sign in" subtitle="Welcome back. Sign in to continue." footer={<>New to TALORA? <Link to="/register" className="font-semibold text-blue hover:underline">Create an account</Link></>}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <FormError message={formError} />
        <Input label="Email" type="email" autoComplete="email" icon={Mail} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} required />
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          icon={Lock}
          trailingIcon={showPassword ? EyeOff : Eye}
          onTrailingIconClick={() => setShowPassword((visible) => !visible)}
          trailingIconLabel={showPassword ? 'Hide password' : 'Show password'}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          error={errors.password}
          required
        />
        <div className="-mt-1 text-right">
          <Link to="/forgot-password" className="text-[14px] font-medium text-blue hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" loading={busy} full>Sign in</Button>
      </form>
      <div className="mt-5 flex items-center gap-3" aria-label="Alternative sign-in">
        <span className="h-px flex-1 bg-border" />
        <span className="text-[13px] text-muted">or</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      {googleConfigured ? (
        <div className="mx-auto mt-4 w-full max-w-[400px]">
          <div className="flex min-h-11 justify-center" ref={googleButtonRef} aria-busy={!googleReady} />
          {!googleReady && <p className="mt-2 text-center text-[14px] text-muted">Loading Google sign-in…</p>}
        </div>
      ) : (
        <Button
          type="button"
          variant="secondary"
          full
          onClick={() => setFormError('Google sign-in is not configured yet. Add the Google OAuth client ID to the frontend and backend environment.')}
        >
          <GoogleIcon />
          Continue with Google
        </Button>
      )}
    </AuthLayout>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="#4285F4" d="M21.35 12.3c0-.71-.06-1.24-.19-1.78H12v3.24h5.38a4.6 4.6 0 0 1-2 3.02l-.02.11 2.9 2.24.2.02c1.83-1.69 2.89-4.18 2.89-6.85Z" />
      <path fill="#34A853" d="M12 21.75c2.66 0 4.89-.87 6.52-2.38l-3.11-2.41c-.83.56-1.94.95-3.41.95-2.58 0-4.77-1.69-5.55-4.03l-.11.01-3.04 2.35-.04.1A9.86 9.86 0 0 0 12 21.75Z" />
      <path fill="#FBBC05" d="M6.45 13.88A6.1 6.1 0 0 1 6.13 12c0-.65.12-1.29.32-1.88v-.11L3.37 7.63l-.1.05A9.84 9.84 0 0 0 2.03 12c0 1.57.37 3.05 1.24 4.32l3.18-2.44Z" />
      <path fill="#EA4335" d="M12 6.09c1.85 0 3.1.8 3.81 1.46l2.78-2.72A9.18 9.18 0 0 0 12 2.25 9.86 9.86 0 0 0 3.27 7.68l3.17 2.44C7.23 7.78 9.42 6.09 12 6.09Z" />
    </svg>
  )
}
