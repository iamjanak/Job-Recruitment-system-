import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { interviews } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { Modal } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { FormError, Input, Select, Textarea } from '../../components/ui/Field'
import { ChoiceChips } from '../../components/ui/ChipsInput'
import { useToast } from '../../components/ui/Toast'
import { useT } from '../../i18n/I18nProvider'

function localInputValue(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Recruiter schedules (or reschedules) an interview. The candidate is notified straight away. */
export function ScheduleInterviewModal({ open, onClose, applicationId, candidateName, existing }) {
  const t = useT()
  const qc = useQueryClient()
  const toast = useToast()
  const start = existing ? new Date(existing.starts_at) : new Date(Date.now() + 24 * 3600 * 1000)
  if (!existing) start.setMinutes(0, 0, 0)
  const [form, setForm] = useState({
    starts_at: localInputValue(start),
    duration_minutes: String(existing?.duration_minutes || 30),
    mode: existing?.mode || 'VIDEO',
    location: existing?.location || '',
    notes: existing?.notes || '',
  })
  const [errors, setErrors] = useState({})
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))
  const m = useMutation({
    mutationFn: () => {
      const body = { ...form, duration_minutes: Number(form.duration_minutes), starts_at: new Date(form.starts_at).toISOString() }
      return existing ? interviews.update(existing.id, body) : interviews.schedule(applicationId, body)
    },
    onSuccess: () => {
      ;['interviews', 'interview', 'recruiter-application', 'pipeline', 'central-pipeline', 'recruiter-applications'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
      toast(t(existing ? 'interview.updated' : 'interview.scheduled'))
      onClose()
    },
    onError: (e) => { const p = parseError(e); setErrors({ ...p.fields, _form: p.message }) },
  })
  return (
    <Modal open={open} onClose={onClose} title={existing ? t('interview.reschedule') : t('interview.scheduleWith', { name: candidateName })}
      footer={<><Button variant="secondary" onClick={onClose}>{t('action.cancel')}</Button><Button onClick={() => m.mutate()} loading={m.isPending}>{existing ? t('action.save') : t('interview.scheduleBtn')}</Button></>}>
      <div className="flex flex-col gap-4">
        <FormError message={errors._form && !Object.keys(errors).some((k) => k !== '_form') ? errors._form : ''} />
        <ChoiceChips label={t('interview.how')} options={['VIDEO', 'AUDIO', 'IN_PERSON'].map((v) => ({ value: v, label: t(`interview.mode.${v}`) }))} value={form.mode} onChange={set('mode')} />
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Input label={t('interview.when')} type="datetime-local" value={form.starts_at} onChange={set('starts_at')} error={errors.starts_at} required />
          <Select label={t('interview.length')} value={form.duration_minutes} onChange={set('duration_minutes')} options={[15, 30, 45, 60, 90].map((n) => ({ value: String(n), label: t('interview.minutes', { n }) }))} />
        </div>
        {form.mode === 'IN_PERSON' && <Input label={t('interview.address')} value={form.location} onChange={set('location')} error={errors.location} required />}
        <Textarea label={t('interview.notes')} optional rows={3} maxLength={1000} value={form.notes} onChange={set('notes')} placeholder={t('interview.notesPlaceholder')} />
        {form.mode !== 'IN_PERSON' && <p className="caption">{t('interview.callHint')}</p>}
      </div>
    </Modal>
  )
}
