import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { recruiter } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { Modal } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { Checkbox, FormError, Select, Textarea } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'

/** Move one or many applications to a new stage, with an optional note the applicant sees. */
export function MoveStageModal({ open, onClose, applicationIds, allowedMoves, title, defaultTo }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [to, setTo] = useState(defaultTo || allowedMoves?.[0]?.value || '')
  const [note, setNote] = useState('')
  const [visible, setVisible] = useState(true)
  const [error, setError] = useState('')
  const bulk = applicationIds.length > 1
  const m = useMutation({
    mutationFn: () => bulk
      ? recruiter.bulkMove({ application_ids: applicationIds, to_status: to, note, visible_to_applicant: visible })
      : recruiter.move(applicationIds[0], { to_status: to, note, visible_to_applicant: visible }),
    onSuccess: (r) => {
      ;['pipeline', 'central-pipeline', 'recruiter-applications', 'recruiter-application', 'dashboard', 'recruiter-jobs', 'recruiter-analytics'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
      if (bulk && r.skipped?.length) toast(`Moved ${r.moved.length}. ${r.skipped.length} could not move to that stage from where they are.`, 'info')
      else toast(`Moved to ${allowedMoves.find((a) => a.value === to)?.label}`)
      setNote('')
      onClose()
    },
    onError: (e) => setError(parseError(e).message),
  })
  return (
    <Modal open={open} onClose={onClose} title={title || (bulk ? `Move ${applicationIds.length} candidates` : 'Move to stage')}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={to === 'REJECTED' ? 'destructive' : 'primary'} onClick={() => m.mutate()} loading={m.isPending} disabled={!to}>{to === 'REJECTED' ? 'Reject' : 'Move'}</Button></>}>
      <div className="flex flex-col gap-4">
        <FormError message={error} />
        <Select label="New stage" value={to} onChange={(e) => setTo(e.target.value)} options={allowedMoves} />
        <Textarea label={visible ? 'Note to the applicant' : 'Private note'} optional rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)}
          placeholder={to === 'INTERVIEW' ? 'e.g. Interview on Thursday at 10:00 at our Baneshwor office.' : to === 'REJECTED' ? 'e.g. Thank you for applying. We chose candidates with more React experience.' : ''} />
        <Checkbox label="Show this update to the applicant" description="They get a notification and see it on their timeline. Untick for an internal-only change." checked={visible} onChange={(e) => setVisible(e.target.checked)} />
      </div>
    </Modal>
  )
}

export const ALL_MOVES = [
  { value: 'UNDER_REVIEW', label: 'Under review' }, { value: 'SHORTLISTED', label: 'Shortlisted' }, { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFERED', label: 'Offered' }, { value: 'HIRED', label: 'Hired' }, { value: 'REJECTED', label: 'Rejected' },
]
