import clsx from 'clsx'
import { useId } from 'react'
import { AlertCircle } from 'lucide-react'

const control = 'w-full rounded-control border bg-white px-3.5 text-[15px] text-navy placeholder:text-muted transition-shadow focus:outline-none focus:ring-2 focus:ring-blue focus:border-blue disabled:bg-bg disabled:text-muted'

/** Label + control + helper + error. Error is announced and linked with aria-describedby. */
export function Field({ label, helper, error, required, children, className, optional }) {
  const id = useId()
  const helpId = `${id}-help`
  const errId = `${id}-err`
  const describedBy = clsx(helper && helpId, error && errId) || undefined
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-[14px] font-medium text-navy">
          {label}
          {required && <span className="text-red" aria-hidden="true"> *</span>}
          {optional && <span className="font-normal text-muted"> (optional)</span>}
        </label>
      )}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, required })}
      {helper && !error && <p id={helpId} className="caption">{helper}</p>}
      {error && (
        <p id={errId} role="alert" className="flex items-start gap-1 text-[13px] text-red-text">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}

export function Input({ label, helper, error, required, optional, className, icon: Icon, trailingIcon: TrailingIcon, onTrailingIconClick, trailingIconLabel, ...rest }) {
  return (
    <Field label={label} helper={helper} error={error} required={required} optional={optional} className={className}>
      {(a) => (
        <div className="relative">
          {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />}
          <input {...a} {...rest} className={clsx(control, 'h-12', Icon && 'pl-11', TrailingIcon && 'pr-11', error ? 'border-red' : 'border-border')} />
          {TrailingIcon && (
            <button
              type="button"
              onClick={onTrailingIconClick}
              className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-bg hover:text-navy"
              aria-label={trailingIconLabel}
              title={trailingIconLabel}
            >
              <TrailingIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </Field>
  )
}

export function Textarea({ label, helper, error, required, optional, className, rows = 4, maxLength, value, ...rest }) {
  return (
    <Field label={label} helper={helper ?? (maxLength ? `${(value || '').length} / ${maxLength}` : undefined)} error={error} required={required} optional={optional} className={className}>
      {(a) => <textarea {...a} {...rest} value={value} maxLength={maxLength} rows={rows} className={clsx(control, 'py-3 leading-[22px]', error ? 'border-red' : 'border-border')} />}
    </Field>
  )
}

export function Select({ label, helper, error, required, optional, className, options, placeholder, ...rest }) {
  return (
    <Field label={label} helper={helper} error={error} required={required} optional={optional} className={className}>
      {(a) => (
        <select {...a} {...rest} className={clsx(control, 'h-12 appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2220%22%20height%3D%2220%22%20fill%3D%22none%22%20stroke%3D%22%2364748B%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m5%208%205%205%205-5%22/%3E%3C/svg%3E")] bg-[right_12px_center] bg-no-repeat pr-10', error ? 'border-red' : 'border-border')}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
    </Field>
  )
}

export function Checkbox({ label, description, className, ...rest }) {
  return (
    <label className={clsx('flex cursor-pointer items-start gap-3 py-1', className)}>
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 rounded-md border-border accent-blue" {...rest} />
      <span>
        <span className="block text-[14px] font-medium text-navy">{label}</span>
        {description && <span className="caption block">{description}</span>}
      </span>
    </label>
  )
}

export function FormError({ message }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-2 rounded-control border border-red/30 bg-red-100 px-3.5 py-3 text-[14px] text-red-text">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
