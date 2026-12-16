import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { auth } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { Modal } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { FormError, Input } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'

export function ChangePasswordModal({ open, onClose }) {
  const toast = useToast()
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const m = useMutation({
    mutationFn: () => auth.changePassword({ current_password: form.current_password, new_password: form.new_password }),
    onSuccess: () => { toast('Password updated'); setForm({ current_password: '', new_password: '', confirm: '' }); onClose() },
    onError: (e) => { const p = parseError(e); setErrors(p.fields); setFormError(p.message) },
  })
  const submit = () => {
    const errs = {}
    if (!form.current_password) errs.current_password = 'Enter your current password.'
    if (form.new_password.length < 8) errs.new_password = 'Use at least 8 characters.'
    if (form.new_password !== form.confirm) errs.confirm = 'Passwords do not match.'
    setErrors(errs)
    if (!Object.keys(errs).length) m.mutate()
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  return (
    <Modal open={open} onClose={onClose} title="Change password" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={m.isPending}>Update password</Button></>}>
      <div className="flex flex-col gap-4">
        <FormError message={Object.keys(errors).length ? '' : formError} />
        <Input label="Current password" type="password" autoComplete="current-password" value={form.current_password} onChange={set('current_password')} error={errors.current_password} />
        <Input label="New password" type="password" autoComplete="new-password" value={form.new_password} onChange={set('new_password')} error={errors.new_password} />
        <Input label="Confirm new password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
      </div>
    </Modal>
  )
}
