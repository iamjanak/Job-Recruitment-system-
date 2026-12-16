import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { notifications as notificationsApi } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/ui/Toast'

const RealtimeContext = createContext({ status: 'off', subscribe: () => () => {} })

// Which cached screens a notification makes stale, by notification type.
const STALE_BY_TYPE = {
  STATUS_CHANGED: [['applications'], ['application'], ['dashboard'], ['interviews']],
  APPLICATION_SUBMITTED: [['applications'], ['dashboard']],
  NEW_APPLICANT: [['recruiter-applications'], ['pipeline'], ['central-pipeline'], ['recruiter-jobs'], ['dashboard'], ['recruiter-analytics']],
  APPLICATION_WITHDRAWN: [['recruiter-applications'], ['pipeline'], ['central-pipeline'], ['recruiter-application'], ['dashboard']],
  INTERVIEW_SCHEDULED: [['interviews'], ['application'], ['applications'], ['dashboard']],
  INTERVIEW_UPDATED: [['interviews'], ['interview'], ['application']],
  INTERVIEW_STARTING: [['interviews'], ['interview']],
  JOB_MATCH: [['recommended'], ['dashboard'], ['jobs']],
  EMPLOYER_VERIFIED: [['employer'], ['dashboard']],
  EMPLOYER_REJECTED: [['employer'], ['dashboard']],
  VACANCY_CLOSED: [['applications'], ['application']],
  ADMIN_NEW_APPLICATION: [['admin-applications'], ['admin-stats'], ['admin-analytics']],
  ADMIN_EMPLOYER_PENDING: [['admin-employers'], ['admin-stats']],
  ADMIN_NEW_REPORT: [['admin-reports'], ['admin-stats']],
}

/**
 * Holds one Server-Sent Events connection per signed-in tab. New notifications appear as toasts and
 * refresh the affected screens straight away; unread badges update without polling.
 */
export function RealtimeProvider({ children }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const [status, setStatus] = useState('off')
  const listeners = useRef(new Set())

  const subscribe = useCallback((fn) => {
    listeners.current.add(fn)
    return () => listeners.current.delete(fn)
  }, [])

  const userId = user?.id
  useEffect(() => {
    if (!userId || typeof EventSource === 'undefined') return undefined
    let source = null
    let timer = null
    let stopped = false
    let attempt = 0
    const emit = (type, data) => listeners.current.forEach((fn) => fn(type, data))

    const schedule = (delay) => {
      if (stopped) return
      attempt += 1
      timer = setTimeout(connect, delay ?? Math.min(30000, 1000 * 2 ** attempt))
    }

    async function connect() {
      if (stopped) return
      setStatus('connecting')
      try {
        const { ticket } = await notificationsApi.streamTicket()
        if (stopped) return
        source = new EventSource(`/api/v1/stream/?ticket=${encodeURIComponent(ticket)}`)
        source.addEventListener('ready', () => { attempt = 0; setStatus('live') })
        source.addEventListener('counts', (e) => qc.setQueryData(['counts'], JSON.parse(e.data)))
        source.addEventListener('notification', (e) => {
          const n = JSON.parse(e.data)
          qc.invalidateQueries({ queryKey: ['notifications'] })
          for (const key of STALE_BY_TYPE[n.type] || []) qc.invalidateQueries({ queryKey: key })
          if (n.type !== 'NEW_MESSAGE') toast(n.title, 'info', n.link ? { label: 'Open', onClick: () => navigate(n.link) } : undefined)
          emit('notification', n)
        })
        source.addEventListener('message', (e) => {
          const d = JSON.parse(e.data)
          qc.invalidateQueries({ queryKey: ['conversations'] })
          qc.invalidateQueries({ queryKey: ['thread', String(d.conversation_id)] })
          qc.invalidateQueries({ queryKey: ['thread', d.conversation_id] })
          qc.invalidateQueries({ queryKey: ['thread-poll'] })
          emit('message', d)
        })
        source.addEventListener('bye', () => { source.close(); attempt = 0; schedule(0) })
        source.onerror = () => { source.close(); setStatus('off'); schedule() }
      } catch {
        setStatus('off')
        schedule()
      }
    }

    connect()
    return () => {
      stopped = true
      clearTimeout(timer)
      source?.close()
      setStatus('off')
    }
  }, [userId, qc, toast, navigate])

  return <RealtimeContext.Provider value={{ status, subscribe }}>{children}</RealtimeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useRealtime = () => useContext(RealtimeContext)
