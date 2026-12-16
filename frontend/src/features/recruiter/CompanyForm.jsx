import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, BadgeCheck, Clock, KeyRound, LogOut } from 'lucide-react'
import { recruiter } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { FormError, Input, Select, Textarea } from '../../components/ui/Field'
import { FileUpload } from '../../components/ui/FileUpload'
import { Avatar } from '../../components/ui/Avatar'
import { Skeleton } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { Logo } from '../../components/Logo'
import { PROVINCES, SIZE_BANDS } from '../../lib/format'
import { ChangePasswordModal } from '../shared/AccountSettings'

const EMPTY = { name: '', industry: '', size_band: '', website: '', city: '', province: '', contact_email: '', description: '' }

function VerificationBanner({ employer }) {
  if (employer.verification_status === 'VERIFIED') return (
    <div className="flex items-start gap-3 rounded-card-sm bg-teal-100 p-4 text-teal-text"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><p className="text-[14px]"><strong>Verified.</strong> Your jobs show a verified badge and can be published.</p></div>
  )
  if (employer.verification_status === 'REJECTED') return (
    <div className="flex items-start gap-3 rounded-card-sm bg-red-100 p-4 text-red-text"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><div className="text-[14px]"><strong>Verification needs changes.</strong> {employer.verification_note} Update your company name or website below to send it for review again.</div></div>
  )
  return (
    <div className="flex items-start gap-3 rounded-card-sm bg-amber-100 p-4 text-amber-text"><Clock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><p className="text-[14px]"><strong>Waiting for verification.</strong> An administrator checks each company before its jobs go live. You can prepare job drafts now.</p></div>
  )
}

function CompanyFields({ initial, onSaved, submitLabel }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const m = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, form[k]]))
      return initial?.slug ? recruiter.updateEmployer(body) : recruiter.createEmployer(body)
    },
    onSuccess: onSaved,
    onError: (e) => { const p = parseError(e); setErrors(p.fields); setFormError(p.message) },
  })
  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    ;['name', 'industry', 'size_band', 'city', 'province', 'description'].forEach((k) => { if (!String(form[k]).trim()) errs[k] = 'This field is required.' })
    if (form.website && !/^https?:\/\/\S+\.\S+/.test(form.website)) errs.website = 'Enter a full address starting with https://'
    if (form.description && form.description.trim().length < 40) errs.description = 'Write at least a couple of sentences (40+ characters) so candidates know who you are.'
    setErrors(errs)
    if (!Object.keys(errs).length) m.mutate()
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormError message={Object.keys(errors).length ? 'Please correct the highlighted fields.' : formError} />
      <Input label="Company name" value={form.name} onChange={set('name')} error={errors.name} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Industry" placeholder="e.g. IT & Software" value={form.industry} onChange={set('industry')} error={errors.industry} required />
        <Select label="Company size" value={form.size_band} onChange={set('size_band')} placeholder="Choose" options={SIZE_BANDS} error={errors.size_band} required />
        <Input label="City" value={form.city} onChange={set('city')} error={errors.city} required />
        <Select label="Province" value={form.province} onChange={set('province')} placeholder="Choose" options={PROVINCES} error={errors.province} required />
        <Input label="Website" type="url" placeholder="https://" value={form.website} onChange={set('website')} error={errors.website} optional helper="Helps our team verify your company faster." />
        <Input label="Contact email for candidates" type="email" value={form.contact_email} onChange={set('contact_email')} error={errors.contact_email} optional />
      </div>
      <Textarea label="About the company" rows={5} maxLength={4000} value={form.description} onChange={set('description')} error={errors.description} required />
      <div><Button type="submit" loading={m.isPending}>{submitLabel}</Button></div>
    </form>
  )
}

export function RecruiterOnboarding() {
  const { refreshUser, user } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="min-h-dvh bg-bg">
      <header className="px-4 py-4 sm:px-8"><Logo to="/recruiter" /></header>
      <main id="main" className="mx-auto max-w-2xl px-4 pb-10">
        <h1 className="h1">Set up your company, {user.first_name}</h1>
        <p className="mt-1 text-muted">Candidates see this on every job you post. An administrator verifies it before your jobs go live.</p>
        <div className="card mt-5 p-5 sm:p-6">
          <CompanyFields submitLabel="Create company profile" onSaved={async () => { await refreshUser(); navigate('/recruiter', { replace: true }) }} />
        </div>
      </main>
    </div>
  )
}

export default function CompanySettingsPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const { logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [pwOpen, setPwOpen] = useState(false)
  const q = useQuery({ queryKey: ['employer'], queryFn: recruiter.employer })
  const [logoError, setLogoError] = useState('')
  const logo = useMutation({
    mutationFn: (file) => { const fd = new FormData(); fd.append('logo', file); return recruiter.updateEmployer(fd) },
    onSuccess: (d) => { qc.setQueryData(['employer'], d); setLogoError(''); toast('Logo updated') },
    onError: (e) => { const p = parseError(e); setLogoError(p.fields.logo || p.message) },
  })
  return (
    <>
      <PageHeader title="Company and account" />
      <PageBody>
        {q.isLoading ? <Skeleton className="h-96 rounded-card" /> : q.data && (
          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <div className="space-y-4">
              <VerificationBanner employer={q.data} />
              <Card><CompanyFields key={q.data.updated_at || q.data.slug} initial={q.data} submitLabel="Save changes" onSaved={(d) => { qc.setQueryData(['employer'], d); refreshUser(); toast('Company profile saved') }} /></Card>
            </div>
            <div className="space-y-4">
              <Card>
                <h2 className="h3 mb-3">Logo</h2>
                <div className="mb-3 flex items-center gap-3"><Avatar name={q.data.name} src={q.data.logo_url ? `${q.data.logo_url}?v=${q.dataUpdatedAt}` : null} size={64} square /><p className="caption">Square PNG, JPG or WEBP, up to 2 MB.</p></div>
                <FileUpload accept=".png,.jpg,.jpeg,.webp" maxMB={2} hint="PNG, JPG or WEBP, up to 2 MB" onFile={(f) => logo.mutate(f)} busy={logo.isPending} error={logoError} />
              </Card>
              <Card padded={false} className="overflow-hidden">
                <button type="button" onClick={() => setPwOpen(true)} className="flex h-14 w-full items-center gap-3 border-b border-border px-4 text-left hover:bg-bg"><KeyRound className="h-5 w-5 text-muted" aria-hidden="true" /><span className="font-medium">Change password</span></button>
                <button type="button" onClick={async () => { await logout(); navigate('/login') }} className="flex h-14 w-full items-center gap-3 px-4 text-left text-red-text hover:bg-red-100/50"><LogOut className="h-5 w-5" aria-hidden="true" /><span className="font-medium">Sign out</span></button>
              </Card>
            </div>
          </div>
        )}
      </PageBody>
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </>
  )
}
