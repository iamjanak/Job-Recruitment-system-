import clsx from 'clsx'
import { useRef, useState } from 'react'
import { UploadCloud } from 'lucide-react'

/** Drag and drop on desktop, tap to pick on mobile. Validates type and size before upload. */
export function FileUpload({ accept = '.pdf,.docx', maxMB = 5, onFile, busy, progress, error, hint = 'PDF or DOCX, up to 5 MB' }) {
  const input = useRef(null)
  const [drag, setDrag] = useState(false)
  const [localError, setLocalError] = useState('')

  const check = (file) => {
    if (!file) return
    const ext = '.' + file.name.split('.').pop().toLowerCase()
    if (!accept.split(',').includes(ext)) return setLocalError(`That file type isn't supported. Use ${hint.split(',')[0]}.`)
    if (file.size > maxMB * 1024 * 1024) return setLocalError(`File is larger than ${maxMB} MB.`)
    setLocalError('')
    onFile(file)
  }
  const shownError = localError || error

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); check(e.dataTransfer.files?.[0]) }}
        disabled={busy}
        className={clsx(
          'flex w-full flex-col items-center gap-2 rounded-card-sm border-2 border-dashed px-4 py-7 text-center transition-colors',
          drag ? 'border-blue bg-blue-100/60' : shownError ? 'border-red/50 bg-red-100/40' : 'border-border bg-subtle hover:border-blue/50',
        )}
      >
        <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-blue shadow-card">
          <UploadCloud className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="text-[15px] font-semibold text-navy">
          {busy ? `Uploading${progress ? ` ${progress}%` : '…'}` : (<><span className="lg:hidden">Tap to choose a file</span><span className="hidden lg:inline">Drag a file here or click to browse</span></>)}
        </span>
        <span className="caption">{hint}</span>
        {busy && progress != null && (
          <span className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-border" aria-hidden="true">
            <span className="block h-full bg-blue transition-all" style={{ width: `${progress}%` }} />
          </span>
        )}
      </button>
      <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} onChange={(e) => { check(e.target.files?.[0]); e.target.value = '' }} />
      {shownError && <p role="alert" className="mt-1.5 text-[13px] text-red-text">{shownError}</p>}
    </div>
  )
}
