import clsx from 'clsx'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Briefcase, Check, Search } from 'lucide-react'
import { AuthLayout } from './AuthLayout'
import { Input, FormError } from '../../components/ui/Field'
import { Button } from '../../components/ui/Button'
import { useAuth, homeFor } from '../../auth/AuthContext'
import { parseError } from '../../api/client'

const ROLES = [
  { value: 'JOBSEEKER', title: 'I want a job', body: 'Search jobs, apply and track your applications.', icon: Search },
  { value: 'RECRUITER', title: 'I am hiring', body: 'Post jobs and manage candidates for your company.', icon: Briefcase },
]

export function passwordProblems(pw) {
  const p = []
  if (pw.length < 8) p.push('at least 8 characters')
  if (/^\d+$/.test(pw)) p.push('not only numbers')
  return p
}

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ role: params.get('role') === 'recruiter' ? 'RECRUITER' : 'JOBSEEKER', first_name: '', last_name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.first_name.trim()) errs.first_name = 'Enter your first name.'
    if (!form.last_name.trim()) errs.last_name = 'Enter your last name.'
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.'
    const pw = passwordProblems(form.password)
    if (pw.length) errs.password = `Password needs ${pw.join(' and ')}.`
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      const user = await register(form)
      navigate(homeFor(user), { replace: true })
    } catch (err) {
      const p = parseError(err)
      setFormError(p.message)
      setErrors(p.fields)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Free for jobseekers and employers." footer={<>Already have an account? <Link to="/login" className="font-semibold text-blue hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <fieldset>
          <legend className="mb-2 text-[14px] font-medium">Account type</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLES.map((r) => {
              const on = form.role === r.value
              return (
                <label key={r.value} className={clsx('relative flex cursor-pointer gap-3 rounded-card-sm border p-3.5 transition-colors', on ? 'border-blue bg-blue-100/50 ring-1 ring-blue' : 'border-border hover:border-blue/50')}>
                  <input type="radio" name="role" value={r.value} checked={on} onChange={set('role')} className="sr-only" />
                  <r.icon className={clsx('mt-0.5 h-5 w-5 shrink-0', on ? 'text-blue' : 'text-muted')} aria-hidden="true" />
                  <span>
                    <span className="block text-[15px] font-semibold">{r.title}</span>
                    <span className="caption block">{r.body}</span>
                  </span>
                  {on && <Check className="absolute right-3 top-3 h-4 w-4 text-blue" aria-hidden="true" />}
                </label>
              )
            })}
          </div>
        </fieldset>
        <FormError message={formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First name" autoComplete="given-name" value={form.first_name} onChange={set('first_name')} error={errors.first_name} required />
          <Input label="Last name" autoComplete="family-name" value={form.last_name} onChange={set('last_name')} error={errors.last_name} required />
        </div>
        <Input label={form.role === 'RECRUITER' ? 'Work email' : 'Email'} type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} required />
        <Input label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} helper="At least 8 characters. Avoid common words and only numbers." required />
        <Button type="submit" loading={busy} full>Create account</Button>
        <p className="caption text-center">We only show your contact details to employers you apply to.</p>
      </form>
    </AuthLayout>
  )
}
