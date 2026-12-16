import clsx from 'clsx'
import { createContext, useCallback, useContext, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(() => {})
const icons = { success: CheckCircle2, error: AlertCircle, info: Info }
const tone = { success: 'text-green', error: 'text-red', info: 'text-blue' }

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback((message, type = 'success', action) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t.slice(-2), { id, message, type, action }])
    setTimeout(() => dismiss(id), type === 'error' || action ? 6000 : 3500)
  }, [dismiss])
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:items-end" aria-live="polite">
        {toasts.map((t) => {
          const Icon = icons[t.type]
          return (
            <div key={t.id} role={t.type === 'error' ? 'alert' : 'status'} className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-card-sm bg-navy px-4 py-3 text-[14px] text-white shadow-raised">
              <Icon className={clsx('mt-0.5 h-5 w-5 shrink-0', tone[t.type], t.type !== 'info' && 'brightness-150')} aria-hidden="true" />
              <span className="flex-1">{t.message}</span>
              {t.action && (
                <button type="button" onClick={() => { t.action.onClick(); dismiss(t.id) }} className="-my-1 shrink-0 rounded-md px-2 py-1 text-[13px] font-semibold text-white underline-offset-2 hover:underline">
                  {t.action.label}
                </button>
              )}
              <button type="button" onClick={() => dismiss(t.id)} className="-m-1 grid h-7 w-7 place-items-center rounded-md text-white/70 hover:text-white" aria-label="Dismiss">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext)
