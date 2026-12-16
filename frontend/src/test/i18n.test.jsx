import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import en from '../i18n/en'
import ne from '../i18n/ne'
import { I18nProvider, translate, useI18n } from '../i18n/I18nProvider'
import { StatusBadge } from '../components/ui/Badge'

const placeholders = (s) => (s.match(/\{\w+\}/g) || []).sort().join()

describe('translations', () => {
  it('has a Nepali string for every English key, with the same placeholders', () => {
    const missing = Object.keys(en).filter((k) => !(k in ne))
    expect(missing).toEqual([])
    const bad = Object.keys(en).filter((k) => placeholders(en[k]) !== placeholders(ne[k]))
    expect(bad).toEqual([])
  })

  it('fills placeholders and falls back to English, then to the key', () => {
    expect(translate('en', 'pipeline.selected', { n: 3 })).toBe('3 selected')
    expect(translate('ne', 'no.such.key')).toBe('no.such.key')
  })

  it('switches the whole UI language and remembers it', () => {
    function Switch() {
      const { setLang } = useI18n()
      return <button type="button" onClick={() => setLang('ne')}>ne</button>
    }
    render(<I18nProvider><Switch /><StatusBadge status="SHORTLISTED" /></I18nProvider>)
    expect(screen.getByText('Shortlisted')).toBeInTheDocument()
    fireEvent.click(screen.getByText('ne'))
    expect(screen.getByText('छनोट सूचीमा')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('ne')
    expect(localStorage.getItem('jb_lang')).toBe('ne')
  })
})
