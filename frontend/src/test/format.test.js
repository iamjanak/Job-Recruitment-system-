import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { auditLabel, closingLabel, formatMoney, initials, plural, salaryRange } from '../lib/format'

describe('format helpers', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-16T10:00:00'))
  })
  afterEach(() => vi.useRealTimers())

  it('formats money in Nepali rupees with Indian digit grouping', () => {
    expect(formatMoney(150000)).toBe('Rs 1,50,000')
    expect(formatMoney(null)).toBe('')
  })

  it('describes salary ranges, including undisclosed ones', () => {
    expect(salaryRange(null, null)).toBe('Salary not disclosed')
    expect(salaryRange(40000, null)).toBe('From Rs 40,000/mo')
    expect(salaryRange(null, 60000)).toBe('Up to Rs 60,000/mo')
    expect(salaryRange(40000, 60000)).toBe('Rs 40,000 – 60,000/mo')
  })

  it('labels closing dates relative to today', () => {
    expect(closingLabel('2026-12-15')).toBe('Closed')
    expect(closingLabel('2026-12-16')).toBe('Closes today')
    expect(closingLabel('2026-12-17')).toBe('Closes tomorrow')
    expect(closingLabel('2026-12-20')).toBe('Closes in 4 days')
    expect(closingLabel('2027-01-19')).toBe('Closes 19 Jan')
  })

  it('pluralises counts', () => {
    expect(plural(1, 'applicant')).toBe('1 applicant')
    expect(plural(0, 'applicant')).toBe('0 applicants')
    expect(plural(3, 'year')).toBe('3 years')
  })

  it('builds initials and readable audit labels', () => {
    expect(initials('Aarati Sharma')).toBe('AS')
    expect(initials('')).toBe('?')
    expect(auditLabel('vacancy.published')).toBe('Job published')
    expect(auditLabel('something.unknown')).toBe('something.unknown')
  })
})
