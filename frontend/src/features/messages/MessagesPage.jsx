import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Send } from 'lucide-react'
import { messages } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { PageHeader } from '../../layouts/PageHeader'
import { Avatar } from '../../components/ui/Avatar'
import { ChatBubble } from '../../components/ChatBubble'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Badge } from '../../components/ui/Badge'
import { useToast } from '../../components/ui/Toast'
import { formatDate, timeAgo } from '../../lib/format'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

function ConversationList({ activeId }) {
  const q = useQuery({ queryKey: ['conversations'], queryFn: messages.conversations, refetchInterval: 60000 })
  if (q.isError) return <ErrorState onRetry={q.refetch} />
  if (q.isLoading) return <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
  if (!q.data.results.length) return <EmptyState illustration="chat" title="No conversations yet" body="A conversation opens for every application. Message the employer or applicant from there." />
  return (
    <ul className="divide-y divide-border">
      {q.data.results.map((c) => (
        <li key={c.id}>
          <Link to={`/messages/${c.id}`} aria-current={String(c.id) === activeId ? 'page' : undefined}
            className={clsx('flex gap-3 px-4 py-3.5 hover:bg-bg', String(c.id) === activeId && 'bg-blue-100/50')}>
            <Avatar name={c.other_party.name} src={c.other_party.logo_url} size={44} square={!!c.other_party.logo_url} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className={clsx('truncate text-[15px]', c.unread ? 'font-bold' : 'font-semibold')}>{c.other_party.name}</p>
                <span className="caption shrink-0">{c.last_message ? timeAgo(c.last_message.created_at) : ''}</span>
              </div>
              <p className="caption truncate">{c.vacancy_title}</p>
              <p className={clsx('mt-0.5 truncate text-[14px]', c.unread ? 'font-semibold text-navy' : 'text-muted')}>
                {c.last_message ? `${c.last_message.is_mine ? 'You: ' : ''}${c.last_message.body}` : 'No messages yet'}
              </p>
            </div>
            {c.unread > 0 && <span className="mt-1 h-5 min-w-5 rounded-full bg-blue px-1.5 text-center text-[12px] font-bold leading-5 text-white">{c.unread}</span>}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Thread({ id }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [text, setText] = useState('')
  const [list, setList] = useState([])
  const bottom = useRef(null)
  const lastId = list.length ? list[list.length - 1].id : null
  const first = useQuery({ queryKey: ['thread', id], queryFn: () => messages.thread(id), refetchOnWindowFocus: false })
  useEffect(() => { if (first.data) setList(first.data.messages) }, [first.data])
  // New messages normally arrive through the live stream; this slow poll only covers a dropped connection.
  useQuery({
    queryKey: ['thread-poll', id, lastId],
    queryFn: async () => {
      const d = await messages.thread(id, lastId)
      if (d.messages.length) { setList((l) => [...l, ...d.messages.filter((m) => !l.some((x) => x.id === m.id))]); qc.invalidateQueries({ queryKey: ['conversations'] }) }
      return d
    },
    enabled: !!first.data,
    refetchInterval: 30000, // safety net; new messages arrive through the live stream
  })
  useEffect(() => { qc.invalidateQueries({ queryKey: ['counts'] }); qc.invalidateQueries({ queryKey: ['conversations'] }) }, [first.data, qc])
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }) }, [list.length])
  const send = useMutation({
    mutationFn: () => messages.send(id, text.trim()),
    onSuccess: (m) => { setList((l) => [...l, m]); setText(''); qc.invalidateQueries({ queryKey: ['conversations'] }) },
    onError: (e) => toast(parseError(e).fields.body || parseError(e).message, 'error'),
  })
  if (first.isError) return <ErrorState message="This conversation is not available." />
  if (first.isLoading) return <div className="p-6"><Skeleton className="h-40" /></div>
  const conv = first.data.conversation
  const appLink = user.role === 'RECRUITER' ? `/recruiter/applications/${conv.application_id}` : `/applications/${conv.application_id}`
  const closed = conv.application_status === 'Withdrawn'

  const groups = []
  list.forEach((m) => {
    const day = formatDate(m.created_at)
    if (!groups.length || groups[groups.length - 1].day !== day) groups.push({ day, items: [] })
    groups[groups.length - 1].items.push(m)
  })

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border bg-white px-2 py-2 sm:px-4">
        <Link to="/messages" className="grid h-11 w-11 place-items-center rounded-control hover:bg-navy/5 lg:hidden" aria-label="Back to conversations"><ArrowLeft className="h-[22px] w-[22px]" aria-hidden="true" /></Link>
        <Avatar name={conv.other_party.name} src={conv.other_party.logo_url} size={40} square={!!conv.other_party.logo_url} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[16px] font-semibold">{conv.other_party.name}</h1>
          <Link to={appLink} className="caption block truncate hover:text-blue hover:underline">{conv.vacancy_title}</Link>
        </div>
        <Badge tone="neutral" className="hidden sm:inline-flex">{conv.application_status}</Badge>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto bg-bg px-3 py-4 sm:px-6" aria-live="polite">
        {list.length === 0 && <p className="py-10 text-center text-[14px] text-muted">No messages yet. Say hello and ask anything about the application.</p>}
        {groups.map((g) => (
          <div key={g.day} className="space-y-2">
            <p className="py-2 text-center caption">{g.day}</p>
            {g.items.map((m) => <ChatBubble key={m.id} message={m} />)}
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {closed ? <p className="border-t border-border bg-white p-4 text-center text-[14px] text-muted">The application was withdrawn, so this conversation is closed.</p> : (
        <form className="flex items-end gap-2 border-t border-border bg-white p-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send.mutate() }}>
          <label className="sr-only" htmlFor="msg">Message</label>
          <textarea id="msg" rows={1} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (text.trim()) send.mutate() } }}
            placeholder="Write a message" className="max-h-32 min-h-12 flex-1 resize-none rounded-control border border-border px-3.5 py-3 text-[15px] focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue" />
          <button type="submit" disabled={!text.trim() || send.isPending} className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-blue text-white hover:bg-blue-hover disabled:bg-blue/40" aria-label="Send message">
            <Send className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
      )}
    </div>
  )
}

export default function MessagesPage() {
  const { id } = useParams()
  useDocumentTitle('Messages')
  return (
    <>
      <div className={clsx(id && 'hidden lg:block')}><PageHeader title="Messages" /></div>
      <div className="lg:px-8 lg:py-4">
        <div className="lg:card lg:grid lg:h-[calc(100dvh-140px)] lg:grid-cols-[340px_1fr] lg:overflow-hidden">
          <div className={clsx('bg-white lg:overflow-y-auto lg:border-r lg:border-border', id && 'hidden lg:block')}><ConversationList activeId={id} /></div>
          <div className={clsx(id ? 'fixed inset-0 z-40 bg-white lg:static lg:z-auto' : 'hidden lg:flex lg:items-center lg:justify-center')}>
            {id ? <Thread key={id} id={id} /> : <EmptyState illustration="chat" title="Choose a conversation" body="Pick a conversation on the left to read and reply." />}
          </div>
        </div>
      </div>
    </>
  )
}
