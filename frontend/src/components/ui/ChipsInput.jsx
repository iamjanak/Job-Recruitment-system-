import clsx from 'clsx'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { Field } from './Field'

/** Multi-select chips with free entry and optional suggestions (fetchSuggestions returns string[]). */
export function ChipsInput({ label, helper, error, value = [], onChange, fetchSuggestions, placeholder = 'Type and press Enter', max = 20, required, optional }) {
  const [text, setText] = useState('')
  const [suggestions, setSuggestions] = useState([])

  useEffect(() => {
    if (!fetchSuggestions || text.trim().length < 1) { setSuggestions([]); return }
    const t = setTimeout(() => fetchSuggestions(text.trim()).then(setSuggestions).catch(() => setSuggestions([])), 200)
    return () => clearTimeout(t)
  }, [text, fetchSuggestions])

  const add = (raw) => {
    const v = raw.trim().replace(/\s+/g, ' ').slice(0, 60)
    if (!v || value.some((x) => x.toLowerCase() === v.toLowerCase()) || value.length >= max) return
    onChange([...value, v])
    setText('')
    setSuggestions([])
  }
  const remove = (v) => onChange(value.filter((x) => x !== v))
  const shown = suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase())).slice(0, 6)

  return (
    <Field label={label} helper={helper ?? `${value.length} of ${max}`} error={error} required={required} optional={optional}>
      {(a) => (
        <div>
          <div className={clsx('flex min-h-12 flex-wrap items-center gap-2 rounded-control border bg-white px-2.5 py-2 focus-within:border-blue focus-within:ring-2 focus-within:ring-blue', error ? 'border-red' : 'border-border')}>
            {value.map((v) => (
              <span key={v} className="inline-flex items-center gap-1 rounded-full bg-blue-100 py-1 pl-3 pr-1 text-[13px] font-medium text-blue-text">
                {v}
                <button type="button" onClick={() => remove(v)} className="grid h-6 w-6 place-items-center rounded-full hover:bg-blue/15" aria-label={`Remove ${v}`}>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
            <input
              {...a}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(text) }
                if (e.key === 'Backspace' && !text && value.length) remove(value[value.length - 1])
              }}
              onBlur={() => text && add(text)}
              placeholder={value.length ? '' : placeholder}
              className="h-8 min-w-[8rem] flex-1 border-0 bg-transparent px-1 text-[15px] outline-none placeholder:text-muted"
            />
          </div>
          {shown.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2" aria-label="Suggestions">
              {shown.map((s) => (
                <button key={s} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(s)} className="rounded-full border border-border bg-white px-3 py-1.5 text-[13px] text-navy hover:border-blue hover:text-blue">
                  + {s}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </Field>
  )
}

/** Single-choice or multi-choice chip group for filters. */
export function ChoiceChips({ options, value, onChange, multiple = false, label }) {
  const isOn = (v) => (multiple ? value.includes(v) : value === v)
  const toggle = (v) => {
    if (multiple) onChange(isOn(v) ? value.filter((x) => x !== v) : [...value, v])
    else onChange(isOn(v) ? '' : v)
  }
  return (
    <fieldset>
      {label && <legend className="mb-2 text-[14px] font-medium text-navy">{label}</legend>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={isOn(o.value)}
            onClick={() => toggle(o.value)}
            className={clsx(
              'min-h-10 rounded-full border px-3.5 text-[14px] font-medium transition-colors',
              isOn(o.value) ? 'border-blue bg-blue text-white' : 'border-border bg-white text-navy hover:border-blue/60',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
