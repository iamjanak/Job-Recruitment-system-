import clsx from 'clsx'
import { useState } from 'react'
import { initials } from '../../lib/format'

const palette = ['bg-blue-100 text-blue-text', 'bg-teal-100 text-teal-text', 'bg-amber-100 text-amber-text', 'bg-green-100 text-green-text']

export function Avatar({ name, src, size = 48, square = false, className }) {
  const [failed, setFailed] = useState(false)
  const tone = palette[(name || '').length % palette.length]
  const style = { width: size, height: size, fontSize: Math.round(size * 0.36) }
  const shape = square ? 'rounded-control' : 'rounded-full'
  if (src && !failed) {
    return <img src={src} alt="" style={style} onError={() => setFailed(true)} className={clsx('shrink-0 border border-border bg-white object-contain', shape, className)} />
  }
  return (
    <span style={style} className={clsx('inline-grid shrink-0 place-items-center font-semibold', shape, tone, className)} aria-hidden="true">
      {initials(name)}
    </span>
  )
}
