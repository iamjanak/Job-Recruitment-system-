import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StatusBadge } from '../components/ui/Badge'
import { StageRail } from '../components/ApplicationProgress'
import { Modal } from '../components/ui/Overlay'
import { homeFor } from '../auth/AuthContext'

describe('StatusBadge', () => {
  it('shows a readable label for each application status', () => {
    render(<StatusBadge status="UNDER_REVIEW" />)
    expect(screen.getByText('Under review')).toBeInTheDocument()
  })

  it('labels rejected applications plainly', () => {
    render(<StatusBadge status="REJECTED" />)
    expect(screen.getByText('Rejected')).toBeInTheDocument()
  })
})

describe('StageRail', () => {
  it('announces the current stage to screen readers', () => {
    render(<StageRail status="SHORTLISTED" />)
    expect(screen.getByRole('img', { name: 'Stage 3 of 6: Shortlisted' })).toBeInTheDocument()
  })

  it('announces an ended application', () => {
    render(<StageRail status="WITHDRAWN" />)
    expect(screen.getByRole('img', { name: /withdrawn/i })).toBeInTheDocument()
  })
})

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(<Modal open={false} title="Apply">body</Modal>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes on Escape and from the close button', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<Modal open onClose={onClose} title="Apply">body</Modal>)
    expect(screen.getByRole('dialog', { name: 'Apply' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

describe('homeFor', () => {
  it('sends each role to its own home', () => {
    expect(homeFor(null)).toBe('/')
    expect(homeFor({ role: 'ADMIN' })).toBe('/admin')
    expect(homeFor({ role: 'RECRUITER', employer_status: 'NONE' })).toBe('/recruiter/onboarding')
    expect(homeFor({ role: 'RECRUITER', employer_status: 'PENDING' })).toBe('/recruiter')
    expect(homeFor({ role: 'JOBSEEKER', onboarding_complete: false })).toBe('/onboarding')
    expect(homeFor({ role: 'JOBSEEKER', onboarding_complete: true })).toBe('/home')
  })
})
