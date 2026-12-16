import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import clsx from 'clsx'
import { auth, profile } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from '../../components/Logo'
import { Button } from '../../components/ui/Button'
import { FormError, Input, Select } from '../../components/ui/Field'
import { ChipsInput } from '../../components/ui/ChipsInput'
import { PROVINCES } from '../../lib/format'
import { ResumeManager } from './ProfileSections'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const STEPS = ['About you', 'Skills', 'CV']

export default function OnboardingPage() {
  useDocumentTitle('Set up your profile')
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({ headline: '', city: '', province: '', years_experience: 0, skills: [] })
  const [error, setError] = useState('')
  const me = useQuery({ queryKey: ['profile'], queryFn: profile.get })

  const finish = async () => {
    const u = await auth.updateMe({ onboarding_complete: true })
    setUser(u)
    navigate('/home', { replace: true })
  }
  const save = useMutation({
    mutationFn: () => profile.update({ ...form, years_experience: Number(form.years_experience || 0) }),
    onSuccess: (d) => { qc.setQueryData(['profile'], d); setError(''); setStep((s) => s + 1) },
    onError: (e) => setError(parseError(e).message),
  })

  return (
    <div className="min-h-dvh bg-bg">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8"><Logo to="/home" /><Button variant="ghost" size="sm" onClick={finish}>Skip for now</Button></header>
      <main id="main" className="mx-auto max-w-lg px-4 pb-10">
        <ol className="mb-6 flex items-center gap-2" aria-label="Setup steps">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center gap-2" aria-current={i === step ? 'step' : undefined}>
              <span className={clsx('grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold', i < step ? 'bg-teal text-white' : i === step ? 'bg-blue text-white' : 'bg-white text-muted ring-1 ring-border')}>
                {i < step ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
              </span>
              <span className={clsx('text-[13px] font-medium', i === step ? 'text-navy' : 'text-muted')}>{s}</span>
            </li>
          ))}
        </ol>
        <div className="card p-5 sm:p-6">
          <FormError message={error} />
          {step === 0 && (
            <div className="flex flex-col gap-4">
              <div><h1 className="h1">Welcome, {user.first_name}</h1><p className="mt-1 text-muted">Tell employers a little about yourself. You can change this later.</p></div>
              <Input label="Headline" placeholder="e.g. Accounting graduate looking for a first role" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} maxLength={120} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                <Select label="Province" value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} placeholder="Choose" options={PROVINCES} />
              </div>
              <Input label="Years of work experience" type="number" min={0} max={60} value={form.years_experience} onChange={(e) => setForm({ ...form, years_experience: e.target.value })} />
              <Button onClick={() => save.mutate()} loading={save.isPending} full>Continue</Button>
            </div>
          )}
          {step === 1 && (
            <div className="flex flex-col gap-4">
              <div><h1 className="h1">Your skills</h1><p className="mt-1 text-muted">We use these to show jobs that ask for them.</p></div>
              <ChipsInput label="Skills" value={form.skills} onChange={(v) => setForm({ ...form, skills: v })} fetchSuggestions={profile.skills} placeholder="e.g. Excel, React, Customer service" />
              <div className="flex gap-2"><Button variant="secondary" onClick={() => setStep(0)}>Back</Button><Button onClick={() => save.mutate()} loading={save.isPending} full>Continue</Button></div>
            </div>
          )}
          {step === 2 && (
            <div className="flex flex-col gap-4">
              <div><h1 className="h1">Upload your CV</h1><p className="mt-1 text-muted">It's sent only to employers you apply to.</p></div>
              <ResumeManager resumes={me.data?.resumes || []} />
              <div className="flex gap-2"><Button variant="secondary" onClick={() => setStep(1)}>Back</Button><Button onClick={finish} full>{me.data?.resumes?.length ? 'Finish' : 'Finish without a CV'}</Button></div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
