import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Bookmark, ChevronRight, FilePlus2, KeyRound, LogOut } from 'lucide-react'
import { profile } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card, SectionHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Checkbox, FormError, Input, Select, Textarea } from '../../components/ui/Field'
import { ChipsInput } from '../../components/ui/ChipsInput'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Avatar } from '../../components/ui/Avatar'
import { useToast } from '../../components/ui/Toast'
import { PROVINCES } from '../../lib/format'
import { EntryList, ResumeManager } from './ProfileSections'
import { ChangePasswordModal } from '../shared/AccountSettings'

const FIELDS = ['first_name', 'last_name', 'headline', 'summary', 'phone', 'city', 'province', 'expected_salary', 'years_experience', 'open_to_work', 'skills']

export default function ProfilePage() {
  const { user, logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['profile'], queryFn: profile.get })
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [pwOpen, setPwOpen] = useState(false)
  useEffect(() => { if (data && !form) setForm(Object.fromEntries(FIELDS.map((k) => [k, data[k] ?? '']))) }, [data, form])
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const save = useMutation({
    mutationFn: () => profile.update({ ...form, expected_salary: form.expected_salary === '' ? null : Number(form.expected_salary), years_experience: Number(form.years_experience || 0) }),
    onSuccess: (d) => { qc.setQueryData(['profile'], d); setErrors({}); setFormError(''); toast('Profile saved'); refreshUser() },
    onError: (e) => { const p = parseError(e); setErrors(p.fields); setFormError(p.message) },
  })

  useEffect(() => {
    if (data && window.location.hash) document.querySelector(window.location.hash)?.scrollIntoView()
  }, [data])

  if (isError) return (<><PageHeader title="Profile" /><PageBody><ErrorState onRetry={refetch} /></PageBody></>)
  if (isLoading || !form) return (<><PageHeader title="Profile" /><PageBody><Skeleton className="h-96 rounded-card" /></PageBody></>)

  const submit = (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.first_name.trim()) errs.first_name = 'Enter your first name.'
    if (!form.last_name.trim()) errs.last_name = 'Enter your last name.'
    if (form.phone && !/^\+?[\d\s-]{7,18}$/.test(form.phone)) errs.phone = 'Enter a valid phone number.'
    setErrors(errs)
    if (!Object.keys(errs).length) save.mutate()
  }

  return (
    <>
      <PageHeader title="Profile" subtitle={`${data.completeness}% complete`} />
      <PageBody>
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            <Card>
              <div className="mb-5 flex items-center gap-4">
                <Avatar name={`${form.first_name} ${form.last_name}`} size={64} />
                <div className="min-w-0">
                  <p className="h2 truncate">{form.first_name} {form.last_name}</p>
                  <p className="truncate text-[14px] text-muted">{data.email}</p>
                </div>
              </div>
              <form onSubmit={submit} noValidate className="flex flex-col gap-4">
                <FormError message={formError} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="First name" value={form.first_name} onChange={set('first_name')} error={errors.first_name} required />
                  <Input label="Last name" value={form.last_name} onChange={set('last_name')} error={errors.last_name} required />
                </div>
                <Input label="Headline" placeholder="e.g. Frontend developer and recent CS graduate" maxLength={120} value={form.headline} onChange={set('headline')} error={errors.headline} />
                <Textarea label="About you" rows={4} maxLength={2000} value={form.summary} onChange={set('summary')} error={errors.summary} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} error={errors.phone} helper="Shown only to employers you apply to." />
                  <Input label="Years of experience" type="number" min={0} max={60} value={form.years_experience} onChange={set('years_experience')} error={errors.years_experience} />
                  <Input label="City" value={form.city} onChange={set('city')} error={errors.city} />
                  <Select label="Province" value={form.province} onChange={set('province')} placeholder="Choose a province" options={PROVINCES} />
                  <Input label="Expected monthly salary (Rs)" type="number" min={0} optional value={form.expected_salary ?? ''} onChange={set('expected_salary')} error={errors.expected_salary} />
                </div>
                <ChipsInput label="Skills" value={form.skills} onChange={(v) => setForm({ ...form, skills: v })} fetchSuggestions={profile.skills} error={errors.skills} helper="Used to show jobs that ask for these skills." />
                <Checkbox label="Open to work" description="Shown to employers when they view your applications." checked={form.open_to_work} onChange={set('open_to_work')} />
                <div><Button type="submit" loading={save.isPending}>Save profile</Button></div>
              </form>
            </Card>
            <Card id="cv"><SectionHeader title="CV / résumé" description="Upload a PDF or DOCX (up to 5 MB), or build one from your profile. Your default CV is pre-selected when you apply." action={<Button variant="secondary" size="sm" icon={FilePlus2} to="/cv-builder">Build a CV</Button>} /><ResumeManager resumes={data.resumes} /></Card>
            <Card><SectionHeader title="Education" /><EntryList kind="education" items={data.education} /></Card>
            <Card><SectionHeader title="Experience" /><EntryList kind="experience" items={data.experience} /></Card>
          </div>
          <div className="space-y-4">
            <Card padded={false} className="overflow-hidden">
              <nav aria-label="Account">
                {[
                  { to: '/saved', icon: Bookmark, label: 'Saved jobs' },
                  { to: '/notifications', icon: Bell, label: 'Notifications' },
                ].map((l) => (
                  <Link key={l.to} to={l.to} className="flex h-14 items-center gap-3 border-b border-border px-4 hover:bg-bg">
                    <l.icon className="h-5 w-5 text-muted" aria-hidden="true" /><span className="flex-1 font-medium">{l.label}</span><ChevronRight className="h-5 w-5 text-muted" aria-hidden="true" />
                  </Link>
                ))}
                <button type="button" onClick={() => setPwOpen(true)} className="flex h-14 w-full items-center gap-3 border-b border-border px-4 text-left hover:bg-bg">
                  <KeyRound className="h-5 w-5 text-muted" aria-hidden="true" /><span className="flex-1 font-medium">Change password</span><ChevronRight className="h-5 w-5 text-muted" aria-hidden="true" />
                </button>
                <button type="button" onClick={async () => { await logout(); navigate('/login') }} className="flex h-14 w-full items-center gap-3 px-4 text-left text-red-text hover:bg-red-100/50">
                  <LogOut className="h-5 w-5" aria-hidden="true" /><span className="font-medium">Sign out</span>
                </button>
              </nav>
            </Card>
            <p className="caption px-1">Signed in as {user.email}</p>
          </div>
        </div>
      </PageBody>
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </>
  )
}
