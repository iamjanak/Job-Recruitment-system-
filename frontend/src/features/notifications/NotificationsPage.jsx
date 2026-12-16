import clsx from 'clsx'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, BadgeCheck, CheckCheck, FileCheck, MessageSquare, RefreshCw, ShieldAlert, Undo2, UserPlus, XCircle } from 'lucide-react'
import { notifications } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState, ErrorState, ListSkeleton, Pagination, Tabs } from '../../components/ui/Feedback'
import { timeAgo } from '../../lib/format'

const ICONS = {
  APPLICATION_SUBMITTED: FileCheck, NEW_APPLICANT: UserPlus, STATUS_CHANGED: RefreshCw, APPLICATION_WITHDRAWN: Undo2,
  NEW_MESSAGE: MessageSquare, EMPLOYER_VERIFIED: BadgeCheck, EMPLOYER_REJECTED: XCircle, VACANCY_HIDDEN: ShieldAlert, VACANCY_CLOSED: XCircle,
}

export default function NotificationsPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [unread, setUnread] = useState('')
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['notifications', unread, page], queryFn: () => notifications.list({ unread: unread || undefined, page }) })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['counts'] }) }
  const readAll = useMutation({ mutationFn: notifications.readAll, onSuccess: refresh })
  const open = async (n) => {
    if (!n.is_read) { await notifications.read(n.id); refresh() }
    if (n.link) navigate(n.link)
  }
  return (
    <>
      <PageHeader title="Notifications" back hideBell actions={<Button variant="ghost" size="sm" icon={CheckCheck} onClick={() => readAll.mutate()} loading={readAll.isPending}>Mark all read</Button>} />
      <PageBody>
        <p className="caption mb-3">In-app notifications. Status changes are also emailed when the server has email configured.</p>
        <Tabs tabs={[{ value: '', label: 'All' }, { value: '1', label: 'Unread' }]} value={unread} onChange={(v) => { setUnread(v); setPage(1) }} />
        <Card padded={false} className="mt-4 overflow-hidden">
          {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <div className="p-4"><ListSkeleton count={3} /></div> : q.data.results.length === 0 ? (
            <EmptyState illustration="done" title={unread ? "You're all caught up" : 'No notifications yet'} body="Updates about applications, messages and your account appear here." />
          ) : (
            <ul className="divide-y divide-border">
              {q.data.results.map((n) => {
                const Icon = ICONS[n.type] || Bell
                return (
                  <li key={n.id}>
                    <button type="button" onClick={() => open(n)} className={clsx('flex w-full gap-3 px-4 py-4 text-left hover:bg-bg', !n.is_read && 'bg-blue-100/40')}>
                      <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-full', n.is_read ? 'bg-bg text-muted' : 'bg-blue-100 text-blue')}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                      <span className="min-w-0 flex-1">
                        <span className={clsx('block text-[15px]', !n.is_read && 'font-semibold')}>{n.title}</span>
                        {n.body && <span className="mt-0.5 block line-clamp-2 text-[14px] text-muted">{n.body}</span>}
                        <span className="caption mt-1 block">{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.is_read && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-blue" aria-label="Unread" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
        {q.data && <Pagination page={page} count={q.data.count} onChange={setPage} />}
      </PageBody>
    </>
  )
}
