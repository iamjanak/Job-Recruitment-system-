import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Mail } from 'lucide-react'
import { AuthLayout } from './AuthLayout'
import { Input, FormError } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { auth } from '../../api/endpoints'
import { parseError } from '../../api/client'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address.')
    setBusy(true)
    try { await auth.requestReset({ email }); setSent(true) } catch (err) { setError(parseError(err).message) } finally { setBusy(false) }
  }
  return (
    <AuthLayout title="Reset your password" subtitle="We'll email you a link to set a new password." footer={<Link to="/login" className="font-semibold text-blue hover:underline">Back to sign in</Link>}>
      {sent ? (
        <div role="status" className="flex gap-3 rounded-card-sm bg-green-100 p-4 text-[15px] text-green-text">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>If an account exists for <strong>{email}</strong>, a reset link is on its way. The link works for one hour.</p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Input label="Email" type="email" icon={Mail} autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} error={error} required />
          <Button type="submit" loading={busy} full>Send reset link</Button>
        </form>
      )}
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (pw.length < 8) errs.new_password = 'Use at least 8 characters.'
    if (pw !== pw2) errs.confirm = 'Passwords do not match.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await auth.confirmReset({ uid: params.get('uid'), token: params.get('token'), new_password: pw })
      setDone(true)
    } catch (err) {
      const p = parseError(err)
      setFormError(p.fields.token || p.message)
      setErrors(p.fields)
    } finally { setBusy(false) }
  }
  return (
    <AuthLayout title="Choose a new password">
      {done ? (
        <div className="flex flex-col gap-4">
          <div role="status" className="flex gap-3 rounded-card-sm bg-green-100 p-4 text-[15px] text-green-text">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> Your password has been reset.
          </div>
          <Button to="/login" full>Sign in</Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <FormError message={formError} />
          <Input label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={errors.new_password} required />
          <Input label="Confirm new password" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errors.confirm} required />
          <Button type="submit" loading={busy} full>Reset password</Button>
        </form>
      )}
    </AuthLayout>
  )
}
