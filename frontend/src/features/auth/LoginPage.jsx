import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, Mail } from 'lucide-react'
import { AuthLayout } from './AuthLayout'
import { Input, FormError } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { useAuth, homeFor } from '../../auth/AuthContext'
import { parseError } from '../../api/client'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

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
    <AuthLayout title="Sign in" subtitle="Welcome back. Sign in to continue." footer={<>New to JobBridge? <Link to="/register" className="font-semibold text-blue hover:underline">Create an account</Link></>}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <FormError message={formError} />
        <Input label="Email" type="email" autoComplete="email" icon={Mail} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} required />
        <Input label="Password" type="password" autoComplete="current-password" icon={Lock} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} required />
        <div className="-mt-1 text-right">
          <Link to="/forgot-password" className="text-[14px] font-medium text-blue hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" loading={busy} full>Sign in</Button>
      </form>
    </AuthLayout>
  )
}
