const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function timeAgo(iso) {
  if (!iso) return ''
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(diff)
  if (abs < 60) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day')
  return formatDate(iso)
}

export function formatDate(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return ''
  const d = iso.length === 10 ? new Date(`${iso}T00:00:00`) : new Date(iso)
  return d.toLocaleDateString('en-GB', opts)
}

export function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function daysUntil(isoDate) {
  if (!isoDate) return null
  // Compare calendar days, so a job closing today is 0 and yesterday is -1, whatever the time now.
  const end = new Date(`${isoDate}T00:00:00`)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((end - today) / 86400000)
}

export function closingLabel(isoDate) {
  const d = daysUntil(isoDate)
  if (d == null) return ''
  if (d < 0) return 'Closed'
  if (d === 0) return 'Closes today'
  if (d === 1) return 'Closes tomorrow'
  if (d <= 7) return `Closes in ${d} days`
  return `Closes ${formatDate(isoDate, { day: 'numeric', month: 'short' })}`
}

export function formatMoney(n) {
  if (n == null) return ''
  return `Rs ${Number(n).toLocaleString('en-IN')}`
}

export function salaryRange(min, max) {
  if (min == null && max == null) return 'Salary not disclosed'
  if (min != null && max != null) return `${formatMoney(min)} – ${Number(max).toLocaleString('en-IN')}/mo`
  return min != null ? `From ${formatMoney(min)}/mo` : `Up to ${formatMoney(max)}/mo`
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('') || '?'
}

export const PROVINCES = [
  { value: 'KOSHI', label: 'Koshi' }, { value: 'MADHESH', label: 'Madhesh' }, { value: 'BAGMATI', label: 'Bagmati' },
  { value: 'GANDAKI', label: 'Gandaki' }, { value: 'LUMBINI', label: 'Lumbini' }, { value: 'KARNALI', label: 'Karnali' },
  { value: 'SUDURPASHCHIM', label: 'Sudurpashchim' }, { value: 'REMOTE', label: 'Remote / Anywhere' },
]
export const EMPLOYMENT_TYPES = [
  { value: 'FULL_TIME', label: 'Full-time' }, { value: 'PART_TIME', label: 'Part-time' }, { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' }, { value: 'TEMPORARY', label: 'Temporary' },
]
export const WORK_MODES = [{ value: 'ONSITE', label: 'On-site' }, { value: 'HYBRID', label: 'Hybrid' }, { value: 'REMOTE', label: 'Remote' }]
export const EXPERIENCE_LEVELS = [
  { value: 'ENTRY', label: 'Entry (0–1 yrs)' }, { value: 'JUNIOR', label: 'Junior (1–3 yrs)' }, { value: 'MID', label: 'Mid (3–5 yrs)' },
  { value: 'SENIOR', label: 'Senior (5+ yrs)' }, { value: 'LEAD', label: 'Lead / Manager' },
]
export const SIZE_BANDS = ['1-10', '11-50', '51-200', '201-500', '500+'].map((v) => ({ value: v, label: `${v} employees` }))
export const POSTED_WITHIN = [{ value: '1', label: 'Last 24 hours' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`

const AUDIT_LABELS = {
  'application.submitted': 'Application submitted',
  'application.status_changed': 'Application stage changed',
  'application.withdrawn': 'Application withdrawn',
  'employer.created': 'Company registered',
  'employer.verified': 'Company verified',
  'employer.rejected': 'Company rejected',
  'employer.pending': 'Company returned to review',
  'report.created': 'Report filed',
  'report.resolved': 'Report resolved',
  'report.dismissed': 'Report dismissed',
  'user.registered': 'Account created',
  'user.password_changed': 'Password changed',
  'user.password_reset': 'Password reset',
  'user.suspended': 'User suspended',
  'user.reactivated': 'User reactivated',
  'vacancy.published': 'Job published',
  'vacancy.closed': 'Job closed',
  'vacancy.hidden': 'Job hidden by moderator',
  'vacancy.unhidden': 'Job restored by moderator',
}

export const auditLabel = (action) => AUDIT_LABELS[action] || action
