import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowUpRight, BriefcaseBusiness, MessageCircle, Search, Send, X } from 'lucide-react'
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
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const q = useQuery({ queryKey: ['conversations'], queryFn: messages.conversations, refetchInterval: 60000 })
  const conversations = q.data?.results || []
  const unreadCount = conversations.filter((c) => c.unread > 0).length
  const needle = search.trim().toLocaleLowerCase()
  const visible = conversations.filter((c) => {
    if (filter === 'unread' && !c.unread) return false
    return !needle || [c.other_party.name, c.vacancy_title, c.last_message?.body]
      .some((value) => value?.toLocaleLowerCase().includes(needle))
  })

  if (q.isError) return <div className="flex h-full items-center justify-center"><ErrorState message="Your conversations could not load." onRetry={q.refetch} /></div>
  if (q.isLoading) return <div className="space-y-4 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[76px] rounded-card-sm" />)}</div>

  return (
    <aside className="flex h-full min-h-0 flex-col bg-white" aria-label="Conversations">
      <div className="shrink-0 border-b border-border p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="caption font-semibold uppercase tracking-[0.12em] text-blue">Inbox</p>
            <h2 className="mt-1 text-[20px] font-bold leading-7">Conversations</h2>
            <p className="mt-0.5 text-[13px] text-muted">
              {conversations.length} {conversations.length === 1 ? 'conversation' : 'conversations'}
              {unreadCount > 0 && <span> · {unreadCount} unread</span>}
            </p>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-full bg-blue-100 text-blue">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>
        <label className="relative mt-4 block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <span className="sr-only">Search conversations</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people or jobs"
            className="h-11 w-full rounded-control border border-border bg-bg pl-9 pr-10 text-[14px] outline-none transition focus:border-blue focus:bg-white focus:ring-2 focus:ring-blue/20" />
          {search && <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-white hover:text-navy" aria-label="Clear search"><X className="h-4 w-4" aria-hidden="true" /></button>}
        </label>
        <div className="mt-3 flex gap-2" role="group" aria-label="Filter conversations">
          {[
            { value: 'all', label: 'All', count: conversations.length },
            { value: 'unread', label: 'Unread', count: unreadCount },
          ].map((item) => (
            <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}
              className={clsx('inline-flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-semibold transition',
                filter === item.value ? 'bg-navy text-white' : 'bg-bg text-muted hover:bg-blue-100 hover:text-navy')}>
              {item.label}<span className={clsx('tabular-nums', filter === item.value ? 'text-white/75' : 'text-muted')}>{item.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {conversations.length === 0 ? (
          <EmptyState illustration="chat" title="No conversations yet" body="A conversation opens when you apply for a job. You can message the employer or applicant here." className="py-12" />
        ) : visible.length === 0 ? (
          <EmptyState illustration="search" title={filter === 'unread' && !search ? 'You’re all caught up' : 'No matches found'}
            body={filter === 'unread' && !search ? 'New messages will appear here.' : 'Try another name or job title.'}
            action={search || filter !== 'all' ? <button type="button" onClick={() => { setSearch(''); setFilter('all') }} className="text-[14px] font-semibold text-blue hover:underline">Clear filters</button> : null}
            className="py-12" />
        ) : (
          <ul className="divide-y divide-border">
            {visible.map((c) => {
              const active = String(c.id) === activeId
              return (
                <li key={c.id}>
                  <Link to={`/messages/${c.id}`} aria-current={active ? 'page' : undefined}
                    className={clsx('flex gap-3 border-l-4 border-transparent px-4 py-4 transition hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue',
                      active && 'border-l-blue bg-blue-100/50', c.unread > 0 && !active && 'bg-blue-100/20')}>
                    <Avatar name={c.other_party.name} src={c.other_party.logo_url} size={46} square={!!c.other_party.logo_url} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className={clsx('truncate text-[14px]', c.unread ? 'font-bold text-navy' : 'font-semibold text-navy')}>{c.other_party.name}</p>
                        <span className="shrink-0 text-[11px] text-muted">{c.last_message ? timeAgo(c.last_message.created_at) : ''}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] font-medium text-muted">{c.vacancy_title}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <p className={clsx('truncate text-[13px]', c.unread ? 'font-semibold text-navy' : 'text-muted')}>
                          {c.last_message ? `${c.last_message.is_mine ? 'You: ' : ''}${c.last_message.body}` : 'Start a conversation'}
                        </p>
                        {c.unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-blue px-1.5 text-[11px] font-bold leading-none text-white">{c.unread}</span>}
                      </div>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </aside>
  )
}

function appendMessages(current, incoming) {
  if (!current) return current
  const existing = new Set(current.messages.map((message) => message.id))
  const added = incoming.filter((message) => !existing.has(message.id))
  return added.length ? { ...current, messages: [...current.messages, ...added] } : current
}

function Thread({ id }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [text, setText] = useState('')
  const bottom = useRef(null)
  const composer = useRef(null)
  const first = useQuery({ queryKey: ['thread', id], queryFn: () => messages.thread(id), refetchOnWindowFocus: false })
  const list = first.data?.messages || []
  const lastId = list.length ? list[list.length - 1].id : null
  // New messages normally arrive through the live stream; this slow poll only covers a dropped connection.
  useQuery({
    queryKey: ['thread-poll', id, lastId],
    queryFn: async () => {
      const d = await messages.thread(id, lastId)
      if (d.messages.length) {
        qc.setQueryData(['thread', id], (current) => appendMessages(current, d.messages))
        qc.invalidateQueries({ queryKey: ['conversations'] })
      }
      return d
    },
    enabled: !!first.data,
    refetchInterval: 30000,
  })
  useEffect(() => { qc.invalidateQueries({ queryKey: ['counts'] }); qc.invalidateQueries({ queryKey: ['conversations'] }) }, [first.data, qc])
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [list.length])
  useEffect(() => {
    if (!composer.current) return
    composer.current.style.height = 'auto'
    composer.current.style.height = `${Math.min(composer.current.scrollHeight, 144)}px`
  }, [text])
  const send = useMutation({
    mutationFn: () => messages.send(id, text.trim()),
    onSuccess: (m) => {
      qc.setQueryData(['thread', id], (current) => appendMessages(current, [m]))
      setText('')
      qc.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: (e) => toast(parseError(e).fields.body || parseError(e).message, 'error'),
  })
  if (first.isError) return <div className="flex h-full items-center justify-center"><ErrorState message="This conversation could not load." onRetry={first.refetch} /></div>
  if (first.isLoading) return <div className="space-y-4 p-6"><Skeleton className="h-14" /><Skeleton className="h-64" /><Skeleton className="h-12" /></div>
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
    <section className="flex h-full min-h-0 flex-col bg-white" aria-label={`Conversation with ${conv.other_party.name}`}>
      <header className="flex min-h-[76px] shrink-0 items-center gap-3 border-b border-border bg-white px-3 sm:px-5">
        <Link to="/messages" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-bg hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue lg:hidden" aria-label="Back to conversations">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <Avatar name={conv.other_party.name} src={conv.other_party.logo_url} size={44} square={!!conv.other_party.logo_url} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-bold text-navy">{conv.other_party.name}</h1>
          <Link to={appLink} className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-[12px] font-medium text-blue hover:underline">
            <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{conv.vacancy_title}</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          </Link>
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <Badge tone={closed ? 'neutral' : 'blue'}>{conv.application_status}</Badge>
          <Link to={appLink} className="grid h-10 w-10 place-items-center rounded-full border border-border text-muted transition hover:border-blue hover:bg-blue-100 hover:text-blue" aria-label="View application" title="View application">
            <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto bg-bg px-3 py-5 sm:px-6" aria-live="polite" aria-relevant="additions text">
        {list.length === 0 ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-blue shadow-card">
              <MessageCircle className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-[18px] font-bold text-navy">Start the conversation</h2>
            <p className="mt-1 max-w-sm text-[14px] leading-6 text-muted">
              Ask about the application for <span className="font-semibold text-navy">{conv.vacancy_title}</span>. Your messages are shared only with the other participant.
            </p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-5">
            {groups.map((g) => (
              <div key={g.day} className="space-y-3">
                <div className="flex items-center gap-3 py-1">
                  <span className="h-px flex-1 bg-border" />
                  <span className="rounded-full border border-border bg-white px-3 py-1 text-[11px] font-medium text-muted">{g.day}</span>
                  <span className="h-px flex-1 bg-border" />
                </div>
                <div className="space-y-2.5">
                  {g.items.map((m) => <ChatBubble key={m.id} message={m} />)}
                </div>
              </div>
            ))}
            <div ref={bottom} />
          </div>
        )}
      </div>

      {closed ? (
        <p className="shrink-0 border-t border-border bg-bg px-4 py-4 text-center text-[13px] text-muted">This application was withdrawn, so the conversation is closed.</p>
      ) : (
        <form className="shrink-0 border-t border-border bg-white px-3 py-3 sm:px-5" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !send.isPending) send.mutate() }}>
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <label className="sr-only" htmlFor="msg">Write a message</label>
            <textarea ref={composer} id="msg" rows={1} value={text} maxLength={2000}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (text.trim() && !send.isPending) send.mutate() } }}
              placeholder="Write a message…" className="max-h-36 min-h-12 flex-1 resize-none rounded-2xl border border-border bg-bg px-4 py-3 text-[14px] leading-5 text-navy outline-none transition placeholder:text-muted focus:border-blue focus:bg-white focus:ring-2 focus:ring-blue/20 disabled:opacity-60"
              disabled={send.isPending} />
            <button type="submit" disabled={!text.trim() || send.isPending}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue text-white shadow-card transition hover:bg-blue-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
              aria-label="Send message" title="Send message">
              <Send className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="mx-auto mt-1.5 flex max-w-3xl items-center justify-between px-1 text-[11px] text-muted">
            <span>Press Enter to send · Shift + Enter for a new line</span>
            {text.length > 1500 && <span className="tabular-nums">{text.length}/2000</span>}
          </div>
        </form>
      )}
    </section>
  )
}

export default function MessagesPage() {
  const { id } = useParams()
  useDocumentTitle('Messages')
  return (
    <>
      <div className={clsx(id && 'hidden lg:block')}><PageHeader title="Messages" subtitle="Keep your application conversations in one place." /></div>
      <div className="lg:px-8 lg:py-4">
        <div className={clsx('lg:card lg:grid lg:h-[calc(100dvh-150px)] lg:min-h-[480px] lg:grid-cols-[350px_minmax(0,1fr)] lg:overflow-hidden',
          id && 'fixed inset-0 z-50 h-dvh bg-white lg:static lg:z-auto lg:h-[calc(100dvh-150px)]')}>
          <div className={clsx('min-h-0 bg-white lg:overflow-y-auto lg:border-r lg:border-border', id && 'hidden lg:block')}>
            <ConversationList activeId={id} />
          </div>
          <div className={clsx(id ? 'fixed inset-0 z-50 h-dvh bg-white lg:static lg:z-auto lg:h-full' : 'hidden lg:flex lg:items-center lg:justify-center')}>
            {id ? <Thread key={id} id={id} /> : <EmptyState illustration="chat" title="Choose a conversation" body="Select a conversation to read messages and reply." />}
          </div>
        </div>
      </div>
    </>
  )
}
