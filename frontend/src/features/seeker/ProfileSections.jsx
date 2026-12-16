import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Download, FileText, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { profile } from '../../api/endpoints'
import { api, parseError } from '../../api/client'
import { Button, IconButton } from '../../components/ui/Button'
import { Checkbox, FormError, Input, Textarea } from '../../components/ui/Field'
import { Modal, ConfirmDialog } from '../../components/ui/Overlay'
import { FileUpload } from '../../components/ui/FileUpload'
import { Badge } from '../../components/ui/Badge'
import { useToast } from '../../components/ui/Toast'
import { formatDate } from '../../lib/format'

const monthYear = (d) => (d ? formatDate(d, { month: 'short', year: 'numeric' }) : 'Present')

/** Download through the API so the auth header is sent; CVs are never public URLs. */
export async function downloadFile(url, filename) {
  const r = await api.get(url.replace('/api/v1', ''), { responseType: 'blob' })
  const href = URL.createObjectURL(r.data)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

function EntryModal({ kind, entry, open, onClose }) {
  const qc = useQueryClient()
  const toast = useToast()
  const isEdu = kind === 'education'
  const empty = isEdu ? { institution: '', qualification: '', field_of_study: '', start_date: '', end_date: '', grade: '' } : { job_title: '', company: '', start_date: '', end_date: '', is_current: false, description: '' }
  const [form, setForm] = useState(entry || empty)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const m = useMutation({
    mutationFn: () => {
      const body = { ...form, end_date: form.end_date || null }
      if (isEdu) return entry ? profile.updateEducation(entry.id, body) : profile.addEducation(body)
      return entry ? profile.updateExperience(entry.id, body) : profile.addExperience(body)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['profile'] }); toast(entry ? 'Changes saved' : `${isEdu ? 'Education' : 'Experience'} added`); onClose() },
    onError: (e) => { const p = parseError(e); setErrors(p.fields); setFormError(p.message) },
  })
  const submit = () => {
    const errs = {}
    const req = isEdu ? ['institution', 'qualification', 'start_date'] : ['job_title', 'company', 'start_date']
    req.forEach((k) => { if (!form[k]) errs[k] = 'This field is required.' })
    if (!isEdu && !form.is_current && !form.end_date) errs.end_date = 'Add an end date or tick "I work here now".'
    if (form.end_date && form.start_date && form.end_date < form.start_date) errs.end_date = 'End date cannot be before the start date.'
    setErrors(errs)
    if (!Object.keys(errs).length) m.mutate()
  }
  return (
    <Modal open={open} onClose={onClose} title={`${entry ? 'Edit' : 'Add'} ${isEdu ? 'education' : 'experience'}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={m.isPending}>Save</Button></>}>
      <div className="flex flex-col gap-4">
        <FormError message={Object.keys(errors).length ? '' : formError} />
        {isEdu ? (
          <>
            <Input label="School or university" value={form.institution} onChange={set('institution')} error={errors.institution} required />
            <Input label="Qualification" placeholder="e.g. BSc (Hons)" value={form.qualification} onChange={set('qualification')} error={errors.qualification} required />
            <Input label="Field of study" optional value={form.field_of_study} onChange={set('field_of_study')} />
          </>
        ) : (
          <>
            <Input label="Job title" value={form.job_title} onChange={set('job_title')} error={errors.job_title} required />
            <Input label="Company" value={form.company} onChange={set('company')} error={errors.company} required />
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Start date" type="date" value={form.start_date} onChange={set('start_date')} error={errors.start_date} required />
          <Input label="End date" type="date" value={form.end_date || ''} onChange={set('end_date')} error={errors.end_date} disabled={!isEdu && form.is_current} optional={isEdu} />
        </div>
        {isEdu ? <Input label="Grade or result" optional value={form.grade} onChange={set('grade')} /> : (
          <>
            <Checkbox label="I work here now" checked={form.is_current} onChange={set('is_current')} />
            <Textarea label="What did you do?" optional rows={4} maxLength={2000} value={form.description} onChange={set('description')} />
          </>
        )}
      </div>
    </Modal>
  )
}

export function EntryList({ kind, items }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [del, setDel] = useState(null)
  const isEdu = kind === 'education'
  const remove = useMutation({
    mutationFn: (id) => (isEdu ? profile.deleteEducation(id) : profile.deleteExperience(id)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['profile'] }); setDel(null); toast('Removed') },
  })
  return (
    <>
      {items.length === 0 ? <p className="text-[14px] text-muted">{isEdu ? 'Add your degree, diploma or school.' : 'Add jobs, internships or volunteering. Leave empty if you are just starting out.'}</p> : (
        <ul className="divide-y divide-border">
          {items.map((e) => (
            <li key={e.id} className="flex items-start gap-3 py-3 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{isEdu ? `${e.qualification}${e.field_of_study ? `, ${e.field_of_study}` : ''}` : e.job_title}</p>
                <p className="text-[14px]">{isEdu ? e.institution : e.company}</p>
                <p className="caption">{monthYear(e.start_date)} – {monthYear(e.end_date)}{e.grade ? ` · ${e.grade}` : ''}</p>
                {e.description && <p className="mt-1 line-clamp-3 text-[14px] text-muted">{e.description}</p>}
              </div>
              <IconButton icon={Pencil} label="Edit" onClick={() => setEditing(e)} className="h-9 w-9" />
              <IconButton icon={Trash2} label="Delete" onClick={() => setDel(e)} className="h-9 w-9 text-red" />
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" size="sm" icon={Plus} className="mt-3" onClick={() => setEditing({})}>Add {isEdu ? 'education' : 'experience'}</Button>
      {editing && <EntryModal kind={kind} entry={editing.id ? editing : null} open onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={() => remove.mutate(del.id)} loading={remove.isPending} destructive title="Delete this entry?" confirmLabel="Delete" body="This removes it from your profile." />
    </>
  )
}

export function ResumeManager({ resumes }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [del, setDel] = useState(null)
  const upload = useMutation({
    mutationFn: (file) => profile.uploadResume(file, (e) => setProgress(Math.round((e.loaded / (e.total || 1)) * 100))),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['profile'] }); toast('CV uploaded'); setError('') },
    onError: (e) => { const p = parseError(e); setError(p.fields.file || p.message) },
    onSettled: () => setProgress(null),
  })
  const makeDefault = useMutation({ mutationFn: profile.defaultResume, onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }) })
  const remove = useMutation({
    mutationFn: (id) => profile.deleteResume(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['profile'] }); setDel(null); toast('CV deleted') },
    onError: (e) => { setDel(null); toast(parseError(e).fields.detail || parseError(e).message, 'error') },
  })
  return (
    <div className="space-y-3">
      {resumes.map((r) => (
        <div key={r.id} className="flex items-center gap-3 rounded-card-sm border border-border p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-red-100 text-red"><FileText className="h-5 w-5" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold">{r.original_name}</p>
            <p className="caption">{(r.size_bytes / 1024).toFixed(0)} KB · {formatDate(r.uploaded_at)}</p>
          </div>
          {r.is_default ? <Badge tone="teal">Default</Badge> : <IconButton icon={Star} label="Make default" onClick={() => makeDefault.mutate(r.id)} className="h-9 w-9" />}
          <IconButton icon={Download} label={`Download ${r.original_name}`} onClick={() => downloadFile(r.download_url, r.original_name)} className="h-9 w-9" />
          <IconButton icon={Trash2} label={`Delete ${r.original_name}`} onClick={() => setDel(r)} className="h-9 w-9 text-red" />
        </div>
      ))}
      {resumes.length < 5 && <FileUpload onFile={(f) => upload.mutate(f)} busy={upload.isPending} progress={progress} error={error} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={() => remove.mutate(del.id)} loading={remove.isPending} destructive title="Delete this CV?" confirmLabel="Delete" body="Employers you already applied to with this CV still need it, so CVs on active applications can't be deleted." />
    </div>
  )
}
