import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { recruiter, jobs, profile } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Checkbox, FormError, Input, Select, Textarea } from '../../components/ui/Field'
import { ChipsInput } from '../../components/ui/ChipsInput'
import { Skeleton } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, PROVINCES, WORK_MODES } from '../../lib/format'

const EMPTY = {
  title: '', summary: '', category: '', employment_type: 'FULL_TIME', work_mode: 'ONSITE', experience_level: 'ENTRY', city: '', province: '',
  description: '', responsibilities: '', qualifications: '', benefits: '', skills: [], salary_min: '', salary_max: '', salary_visible: true, openings: 1, closing_date: '',
}
const today = () => new Date().toISOString().slice(0, 10)

/** Client checks mirror the server's publish rules so recruiters see problems before submitting (FR-02). */
function validate(f, publishing) {
  const e = {}
  if (f.title.trim().length < 4) e.title = 'Use a clear job title of at least 4 characters.'
  if (f.salary_min !== '' && f.salary_max !== '' && Number(f.salary_min) > Number(f.salary_max)) e.salary_max = 'Maximum must be at least the minimum.'
  if (f.closing_date && f.closing_date <= today()) e.closing_date = 'Closing date must be in the future.'
  if (publishing) {
    if (!f.category) e.category = 'Choose a category.'
    if (!f.description.trim()) e.description = 'Add a job description.'
    if (!f.responsibilities.trim()) e.responsibilities = 'List the main responsibilities.'
    if (!f.qualifications.trim()) e.qualifications = 'List the required qualifications.'
    if (!f.closing_date) e.closing_date = 'Set a closing date.'
    if (!f.skills.length) e.skills = 'Add at least one required skill.'
    if (f.work_mode !== 'REMOTE' && (!f.city.trim() || !f.province)) e.city = 'Add a city and province for on-site or hybrid roles.'
  }
  return e
}

export default function JobFormPage() {
  const { id } = useParams()
  const editing = !!id
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const cats = useQuery({ queryKey: ['categories'], queryFn: jobs.categories })
  const existing = useQuery({ queryKey: ['recruiter-job', id], queryFn: () => recruiter.job(id), enabled: editing })
  const employer = useQuery({ queryKey: ['employer'], queryFn: recruiter.employer })
  const [form, setForm] = useState(editing ? null : EMPTY)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  useEffect(() => {
    if (existing.data && !form) setForm(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, existing.data[k] ?? EMPTY[k]])))
  }, [existing.data, form])
  useEffect(() => { if (!editing && employer.data && form && !form.city) setForm((f) => ({ ...f, city: employer.data.city, province: employer.data.province })) }, [employer.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: async (publish) => {
      const body = { ...form, category: form.category || null, salary_min: form.salary_min === '' ? null : Number(form.salary_min), salary_max: form.salary_max === '' ? null : Number(form.salary_max), closing_date: form.closing_date || null, openings: Number(form.openings || 1) }
      const saved = editing ? await recruiter.updateJob(id, body) : await recruiter.createJob(body)
      if (publish && saved.status !== 'PUBLISHED') return recruiter.publishJob(saved.id)
      return saved
    },
    onSuccess: (job, publish) => {
      qc.invalidateQueries({ queryKey: ['recruiter-jobs'] })
      qc.invalidateQueries({ queryKey: ['recruiter-job'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast(publish ? 'Job published' : editing ? 'Changes saved' : 'Draft saved')
      navigate(`/recruiter/jobs/${job.id}`, { replace: true })
    },
    onError: (e) => {
      const p = parseError(e)
      setErrors(p.fields)
      setFormError(p.fields.employer || p.message)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
  })
  const submit = (publish) => {
    const errs = validate(form, publish)
    setErrors(errs)
    setFormError(Object.keys(errs).length ? 'Please complete the highlighted fields.' : '')
    if (Object.keys(errs).length) { window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    save.mutate(publish)
  }

  if (!form) return (<><PageHeader title="Edit job" back /><PageBody><Skeleton className="h-96 rounded-card" /></PageBody></>)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const published = existing.data?.status === 'PUBLISHED'
  const canPublish = employer.data?.verification_status === 'VERIFIED'

  return (
    <>
      <PageHeader title={editing ? 'Edit job' : 'Post a job'} back />
      <PageBody>
        <div className="mx-auto max-w-3xl space-y-4">
          <FormError message={formError} />
          {!canPublish && employer.data && <p className="rounded-card-sm bg-amber-100 p-3 text-[14px] text-amber-text">You can save this as a draft. Publishing unlocks once an administrator verifies your company.</p>}
          <Card as="fieldset">
            <legend className="h3 float-left mb-4 w-full">Basics</legend>
            <div className="clear-both flex flex-col gap-4">
              <Input label="Job title" value={form.title} onChange={set('title')} error={errors.title} maxLength={120} required />
              <Input label="One-line summary" value={form.summary} onChange={set('summary')} maxLength={300} optional helper="Shown on job cards in search results." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Category" value={form.category || ''} onChange={set('category')} placeholder="Choose a category" options={(cats.data || []).map((c) => ({ value: c.slug, label: c.name }))} error={errors.category} required />
                <Select label="Job type" value={form.employment_type} onChange={set('employment_type')} options={EMPLOYMENT_TYPES} />
                <Select label="Experience level" value={form.experience_level} onChange={set('experience_level')} options={EXPERIENCE_LEVELS} />
                <Input label="Openings" type="number" min={1} max={500} value={form.openings} onChange={set('openings')} error={errors.openings} />
              </div>
            </div>
          </Card>
          <Card as="fieldset">
            <legend className="h3 float-left mb-4 w-full">Location</legend>
            <div className="clear-both grid gap-4 sm:grid-cols-3">
              <Select label="Work mode" value={form.work_mode} onChange={set('work_mode')} options={WORK_MODES} />
              <Input label="City" value={form.city} onChange={set('city')} error={errors.city} required={form.work_mode !== 'REMOTE'} />
              <Select label="Province" value={form.province} onChange={set('province')} placeholder="Choose" options={PROVINCES} error={errors.province} />
            </div>
          </Card>
          <Card as="fieldset">
            <legend className="h3 float-left mb-4 w-full">Details</legend>
            <div className="clear-both flex flex-col gap-4">
              <Textarea label="Job description" rows={5} maxLength={6000} value={form.description} onChange={set('description')} error={errors.description} required />
              <Textarea label="Responsibilities" rows={5} maxLength={4000} value={form.responsibilities} onChange={set('responsibilities')} error={errors.responsibilities} helper="One per line. Each line becomes a bullet point." required />
              <Textarea label="Qualifications" rows={4} maxLength={4000} value={form.qualifications} onChange={set('qualifications')} error={errors.qualifications} helper="One per line." required />
              <ChipsInput label="Required skills" value={form.skills} onChange={(v) => setForm({ ...form, skills: v })} fetchSuggestions={profile.skills} error={errors.skills} required />
              <Textarea label="Benefits" rows={3} maxLength={2000} value={form.benefits} onChange={set('benefits')} helper="One per line." optional />
            </div>
          </Card>
          <Card as="fieldset">
            <legend className="h3 float-left mb-4 w-full">Salary and deadline</legend>
            <div className="clear-both flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Minimum monthly salary (Rs)" type="number" min={0} value={form.salary_min ?? ''} onChange={set('salary_min')} error={errors.salary_min} optional />
                <Input label="Maximum monthly salary (Rs)" type="number" min={0} value={form.salary_max ?? ''} onChange={set('salary_max')} error={errors.salary_max} optional />
              </div>
              <Checkbox label="Show salary to candidates" description="Jobs with a visible salary appear in salary-filtered searches." checked={form.salary_visible} onChange={set('salary_visible')} />
              <Input label="Closing date" type="date" min={today()} value={form.closing_date || ''} onChange={set('closing_date')} error={errors.closing_date} helper="Up to 180 days ahead. The job leaves search results automatically after this date." required className="sm:max-w-xs" />
            </div>
          </Card>
          <div className="sticky bottom-16 z-20 -mx-4 flex flex-col-reverse gap-2 border-t border-border bg-white/95 p-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 lg:bottom-0">
            {!published && <Button variant="secondary" onClick={() => submit(false)} loading={save.isPending && save.variables === false}>Save draft</Button>}
            {published ? <Button onClick={() => submit(false)} loading={save.isPending}>Save changes</Button> : <Button onClick={() => submit(true)} disabled={!canPublish} loading={save.isPending && save.variables === true}>Publish job</Button>}
          </div>
        </div>
      </PageBody>
    </>
  )
}
