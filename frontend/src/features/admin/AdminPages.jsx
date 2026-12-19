import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Briefcase, Building2, ExternalLink, FileText, Flag, Search, ShieldCheck, Tags, Users } from 'lucide-react'
import { admin, adminApplications } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card, SectionHeader } from '../../components/ui/Card'
import { StatCard } from '../../components/ui/StatCard'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Overlay'
import { FormError, Input, Textarea } from '../../components/ui/Field'
import { EmptyState, ErrorState, ListSkeleton, Pagination, Skeleton, Tabs } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { formatDate, formatDateTime, timeAgo, auditLabel } from '../../lib/format'

const VERIFY_TONE = { PENDING: 'amber', VERIFIED: 'teal', REJECTED: 'red' }
const VERIFY_LABEL = { PENDING: 'Pending', VERIFIED: 'Verified', REJECTED: 'Rejected' }

/** A reason/note prompt used by every admin action, because each one is written to the audit log. */
function ReasonModal({ open, onClose, title, label, required, confirmLabel, destructive, onSubmit, loading, error, body }) {
  const [text, setText] = useState('')
  const [local, setLocal] = useState('')
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={destructive ? 'destructive' : 'primary'} loading={loading} onClick={() => { if (required && !text.trim()) return setLocal('This is required.'); onSubmit(text) }}>{confirmLabel}</Button></>}>
      {body && <p className="mb-4 text-[15px] text-muted">{body}</p>}
      <FormError message={error} />
      <Textarea label={label} required={required} optional={!required} rows={3} maxLength={500} value={text} onChange={(e) => { setText(e.target.value); setLocal('') }} error={local} />
    </Modal>
  )
}

function useAdminAction(keys, success) {
  const qc = useQueryClient()
  const toast = useToast()
  const [error, setError] = useState('')
  const m = useMutation({
    mutationFn: ({ fn, args }) => fn(...args),
    onSuccess: () => { keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast(success); setError('') },
    onError: (e) => setError(parseError(e).message),
  })
  return { ...m, error, setError }
}

export function AdminOverview() {
  const q = useQuery({ queryKey: ['admin-stats'], queryFn: admin.stats })
  const pending = useQuery({ queryKey: ['admin-employers', 'PENDING', '', 1], queryFn: () => admin.employers({ verification_status: 'PENDING' }) })
  const audit = useQuery({ queryKey: ['admin-audit', '', 1], queryFn: () => admin.audit({ page: 1 }) })
  const s = q.data
  return (
    <>
      <PageHeader title="Admin overview" />
      <PageBody className="space-y-5">
        {q.isError ? <ErrorState onRetry={q.refetch} /> : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {!s ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[116px] rounded-card" />) : (
              <>
                <StatCard label="Users" value={s.users.total} icon={Users} delta={s.users.new_this_week} deltaLabel="this week" />
                <StatCard label="Employers awaiting review" value={s.employers.pending} icon={ShieldCheck} deltaLabel={`${s.employers.verified} verified`} />
                <StatCard label="Live jobs" value={s.vacancies.live} icon={Briefcase} deltaLabel={`${s.vacancies.hidden} hidden by moderators`} />
                <StatCard label="Open reports" value={s.reports.open} icon={Flag} deltaLabel={`${s.applications.this_week} applications this week`} />
              </>
            )}
          </div>
        )}
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <SectionHeader title="Verification queue" action={<Link to="/admin/employers" className="text-[14px] font-semibold text-blue hover:underline">Review all</Link>} />
            {pending.isLoading ? <Skeleton className="h-32" /> : pending.data?.results.length ? (
              <ul className="divide-y divide-border">{pending.data.results.slice(0, 5).map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-3"><Building2 className="h-5 w-5 text-muted" aria-hidden="true" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{e.name}</p><p className="caption truncate">{e.owner_email} · {timeAgo(e.created_at)}</p></div><Badge tone="amber">Pending</Badge></li>
              ))}</ul>
            ) : <EmptyState illustration="done" title="Queue is empty" body="No employers are waiting for verification." className="py-6" />}
          </Card>
          <Card>
            <SectionHeader title="Recent activity" action={<Link to="/admin/audit" className="text-[14px] font-semibold text-blue hover:underline">Audit log</Link>} />
            {audit.isLoading ? <Skeleton className="h-32" /> : (
              <ul className="divide-y divide-border">{audit.data?.results.slice(0, 6).map((l) => (
                <li key={l.id} className="py-2.5 text-[14px]"><span className="font-medium">{auditLabel(l.action)}</span> <span className="text-muted">by {l.actor_email || 'system'}</span><span className="caption block truncate">{l.target_label} · {timeAgo(l.created_at)}</span></li>
              ))}</ul>
            )}
          </Card>
        </div>
        <Card>
          <SectionHeader title="Latest applications" description="Every application submitted on JobBridge. New ones also arrive as notifications." action={<Link to="/admin/applications" className="text-[14px] font-semibold text-blue hover:underline">View all</Link>} />
          {!s ? <Skeleton className="h-32" /> : s.recent_applications?.length ? (
            <ul className="divide-y divide-border">{s.recent_applications.map((a) => (
              <li key={a.id}><Link to={`/admin/applications/${a.id}`} className="flex items-center gap-3 py-3 hover:text-blue"><FileText className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" /><div className="min-w-0 flex-1"><p className="truncate font-semibold">{a.applicant_name} applied for {a.vacancy_title}</p><p className="caption truncate">{a.employer_name} · {timeAgo(a.submitted_at)}</p></div><StatusBadge status={a.status} /></Link></li>
            ))}</ul>
          ) : <EmptyState title="No applications yet" body="Applications appear here as soon as jobseekers apply." className="py-6" />}
        </Card>
      </PageBody>
    </>
  )
}

export function AdminApplications() {
  const [status, setStatus] = useState('')
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['admin-applications', status, search, page], queryFn: () => adminApplications.list({ status: status || undefined, q: search || undefined, page }), placeholderData: keepPreviousData })
  return (
    <>
      <PageHeader title="Applications" subtitle="Read-only oversight of every application. Stages are changed by recruiters only." />
      <PageBody>
        <form role="search" onSubmit={(e) => { e.preventDefault(); setSearch(text); setPage(1) }}>
          <label className="flex h-12 items-center gap-2 rounded-control border border-border bg-white px-3 focus-within:border-blue focus-within:ring-2 focus-within:ring-blue">
            <Search className="h-5 w-5 text-muted" aria-hidden="true" /><span className="sr-only">Search applications</span>
            <input value={text} onChange={(e) => setText(e.target.value)} onBlur={() => { setSearch(text); setPage(1) }} placeholder="Search by candidate, job or company" className="h-full w-full bg-transparent outline-none placeholder:text-muted" />
          </label>
        </form>
        <Tabs className="mt-3" value={status} onChange={(v) => { setStatus(v); setPage(1) }} tabs={[{ value: '', label: 'All' }, { value: 'SUBMITTED', label: 'Submitted' }, { value: 'UNDER_REVIEW', label: 'Under review' }, { value: 'SHORTLISTED', label: 'Shortlisted' }, { value: 'INTERVIEW', label: 'Interview' }, { value: 'OFFERED', label: 'Offered' }, { value: 'HIRED', label: 'Hired' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'WITHDRAWN', label: 'Withdrawn' }]} />
        <div className="mt-4">
          {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <ListSkeleton /> : q.data.results.length === 0 ? <EmptyState title="No applications found" body={search || status ? 'Try another search or filter.' : 'Applications appear here as soon as jobseekers apply.'} /> : (
            <Card padded={false}>
              <ul className="divide-y divide-border">{q.data.results.map((a) => (
                <li key={a.id}><Link to={`/admin/applications/${a.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-bg">
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{a.applicant_name} <span className="font-normal text-muted">· {a.applicant_email}</span></p><p className="caption truncate">{a.vacancy_title} at {a.employer_name} · applied {formatDate(a.submitted_at)}</p></div>
                  <StatusBadge status={a.status} />
                </Link></li>
              ))}</ul>
            </Card>
          )}
          {q.data && <Pagination page={page} count={q.data.count} onChange={setPage} />}
        </div>
      </PageBody>
    </>
  )
}

export function AdminApplicationDetail() {
  const { id } = useParams()
  const q = useQuery({ queryKey: ['admin-application', id], queryFn: () => adminApplications.detail(id) })
  if (q.isError) return (<><PageHeader title="Application" back="/admin/applications" /><PageBody><ErrorState message="This application could not be found." /></PageBody></>)
  if (q.isLoading) return (<><PageHeader title="Application" back="/admin/applications" /><PageBody><Skeleton className="h-64 rounded-card" /></PageBody></>)
  const a = q.data
  return (
    <>
      <PageHeader title={a.applicant_name} subtitle={`${a.vacancy_title} at ${a.employer_name}`} back="/admin/applications" />
      <PageBody className="space-y-4">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="h3">Current stage</h2><StatusBadge status={a.status} /></div>
          <dl className="mt-4 grid gap-3 rounded-card-sm bg-bg p-4 text-[14px] sm:grid-cols-3">
            <div><dt className="caption">Candidate</dt><dd className="font-medium">{a.applicant_name}<span className="block text-muted">{a.applicant_email}</span></dd></div>
            <div><dt className="caption">Job</dt><dd className="font-medium"><Link className="text-blue hover:underline" to={`/jobs/${a.vacancy_slug}`}>{a.vacancy_title}</Link><span className="block text-muted">{a.employer_name}</span></dd></div>
            <div><dt className="caption">Submitted</dt><dd className="font-medium">{formatDateTime(a.submitted_at)}</dd></div>
          </dl>
          <p className="caption mt-3">CVs, cover letters and private recruiter notes are not shown here: admins oversee the process, they do not read candidates' documents.</p>
        </Card>
        <Card>
          <SectionHeader title="Stage history" />
          <ol className="space-y-3">{(a.history || []).map((h, i) => (
            <li key={i} className="flex items-start gap-3 text-[14px]"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue" aria-hidden="true" /><div><p className="font-medium">{h.label}</p><p className="caption">{formatDateTime(h.changed_at)} · by {h.by}</p></div></li>
          ))}</ol>
        </Card>
      </PageBody>
    </>
  )
}

export function AdminEmployers() {
  const [status, setStatus] = useState('PENDING')
  const [page, setPage] = useState(1)
  const [acting, setActing] = useState(null)
  const q = useQuery({ queryKey: ['admin-employers', status, '', page], queryFn: () => admin.employers({ verification_status: status || undefined, page }), placeholderData: keepPreviousData })
  const act = useAdminAction(['admin-employers', 'admin-stats'], 'Decision saved and the recruiter was notified')
  return (
    <>
      <PageHeader title="Employer verification" />
      <PageBody>
        <Tabs tabs={[{ value: 'PENDING', label: 'Pending' }, { value: 'VERIFIED', label: 'Verified' }, { value: 'REJECTED', label: 'Rejected' }, { value: '', label: 'All' }]} value={status} onChange={(v) => { setStatus(v); setPage(1) }} />
        <div className="mt-4">
          {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <ListSkeleton /> : q.data.results.length === 0 ? <EmptyState illustration="done" title="Nothing here" body="No employers match this filter." /> : (
            <div className="grid gap-3 lg:grid-cols-2">
              {q.data.results.map((e) => (
                <Card key={e.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><h2 className="h3">{e.name}</h2><p className="caption">{e.industry} · {e.city} · registered {formatDate(e.created_at)}</p></div>
                    <Badge tone={VERIFY_TONE[e.verification_status]}>{VERIFY_LABEL[e.verification_status]}</Badge>
                  </div>
                  <p className="mt-3 line-clamp-3 text-[14px]">{e.description}</p>
                  <dl className="mt-3 space-y-1 text-[14px]">
                    <div className="flex gap-2"><dt className="w-24 shrink-0 text-muted">Recruiter</dt><dd className="truncate">{e.owner_name} ({e.owner_email})</dd></div>
                    <div className="flex gap-2"><dt className="w-24 shrink-0 text-muted">Website</dt><dd className="truncate">{e.website ? <a href={e.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue hover:underline">{e.website}<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a> : 'Not given'}</dd></div>
                    <div className="flex gap-2"><dt className="w-24 shrink-0 text-muted">Jobs</dt><dd>{e.job_count}</dd></div>
                    {e.verification_note && <div className="flex gap-2"><dt className="w-24 shrink-0 text-muted">Note</dt><dd>{e.verification_note}</dd></div>}
                  </dl>
                  <div className="mt-4 flex gap-2">
                    {e.verification_status !== 'VERIFIED' && <Button size="sm" onClick={() => setActing({ e, kind: 'verify' })}>Verify</Button>}
                    {e.verification_status !== 'REJECTED' && <Button size="sm" variant="secondary" onClick={() => setActing({ e, kind: 'reject' })}>{e.verification_status === 'VERIFIED' ? 'Revoke' : 'Reject'}</Button>}
                  </div>
                </Card>
              ))}
            </div>
          )}
          {q.data && <Pagination page={page} count={q.data.count} onChange={setPage} />}
        </div>
      </PageBody>
      {acting && (
        <ReasonModal open onClose={() => { setActing(null); act.setError('') }} error={act.error} loading={act.isPending}
          title={acting.kind === 'verify' ? `Verify ${acting.e.name}?` : `Reject ${acting.e.name}?`}
          body={acting.kind === 'verify' ? 'Their published jobs will appear in search with a verified badge.' : 'Their jobs will be hidden from search. The recruiter sees your note and can update their details.'}
          label={acting.kind === 'verify' ? 'Note to the recruiter' : 'What needs to change?'} required={acting.kind === 'reject'}
          confirmLabel={acting.kind === 'verify' ? 'Verify' : 'Reject'} destructive={acting.kind === 'reject'}
          onSubmit={(note) => act.mutate({ fn: acting.kind === 'verify' ? admin.verify : admin.reject, args: [acting.e.id, note] }, { onSuccess: () => setActing(null) })} />
      )}
    </>
  )
}

export function AdminReports() {
  const [status, setStatus] = useState('OPEN')
  const [page, setPage] = useState(1)
  const [acting, setActing] = useState(null)
  const q = useQuery({ queryKey: ['admin-reports', status, page], queryFn: () => admin.reports({ status: status || undefined, page }) })
  const act = useAdminAction(['admin-reports', 'admin-stats', 'admin-jobs'], 'Saved')
  return (
    <>
      <PageHeader title="Reports" />
      <PageBody>
        <Tabs tabs={[{ value: 'OPEN', label: 'Open' }, { value: 'RESOLVED', label: 'Resolved' }, { value: 'DISMISSED', label: 'Dismissed' }]} value={status} onChange={(v) => { setStatus(v); setPage(1) }} />
        <div className="mt-4">
          {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <ListSkeleton /> : q.data.results.length === 0 ? <EmptyState illustration="done" title="No reports" body="Reports from users about jobs, employers or messages appear here." /> : (
            <div className="grid gap-3">
              {q.data.results.map((r) => (
                <Card key={r.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><Badge tone="neutral">{r.target_type.toLowerCase()}</Badge> <span className="ml-1 font-semibold">{r.reason_label}</span></div>
                    <span className="caption">{formatDateTime(r.created_at)}</span>
                  </div>
                  <p className="mt-2 text-[15px]">{r.target_summary?.label || 'The reported item no longer exists.'}</p>
                  {r.details && <p className="mt-2 rounded-control bg-bg px-3 py-2 text-[14px]">"{r.details}"</p>}
                  <p className="caption mt-2">Reported by {r.reporter_email}{r.resolved_by_email && ` · closed by ${r.resolved_by_email}: ${r.resolution_note || 'no note'}`}</p>
                  {r.status === 'OPEN' && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {r.target_type === 'VACANCY' && r.target_summary && !r.target_summary.hidden && <Button size="sm" variant="destructive" onClick={() => setActing({ r, kind: 'hide' })}>Hide job</Button>}
                      {r.target_type === 'VACANCY' && r.target_summary?.slug && <Button size="sm" variant="secondary" to={`/jobs/${r.target_summary.slug}`}>View job</Button>}
                      <Button size="sm" onClick={() => setActing({ r, kind: 'resolve' })}>Mark resolved</Button>
                      <Button size="sm" variant="ghost" onClick={() => setActing({ r, kind: 'dismiss' })}>Dismiss</Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
          {q.data && <Pagination page={page} count={q.data.count} onChange={setPage} />}
        </div>
      </PageBody>
      {acting && (
        <ReasonModal open onClose={() => { setActing(null); act.setError('') }} error={act.error} loading={act.isPending}
          title={{ hide: 'Hide this job?', resolve: 'Resolve report', dismiss: 'Dismiss report' }[acting.kind]}
          body={acting.kind === 'hide' ? 'The job leaves search immediately. The recruiter is notified with your reason.' : undefined}
          label={acting.kind === 'hide' ? 'Reason shown to the recruiter' : 'Resolution note'} required={acting.kind === 'hide'}
          confirmLabel={{ hide: 'Hide job', resolve: 'Resolve', dismiss: 'Dismiss' }[acting.kind]} destructive={acting.kind === 'hide'}
          onSubmit={(text) => {
            const call = acting.kind === 'hide' ? { fn: admin.hide, args: [acting.r.target_id, text] } : { fn: acting.kind === 'resolve' ? admin.resolve : admin.dismiss, args: [acting.r.id, text] }
            act.mutate(call, { onSuccess: () => setActing(null) })
          }} />
      )}
    </>
  )
}

export function AdminUsers() {
  const [role, setRole] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [acting, setActing] = useState(null)
  const list = useQuery({ queryKey: ['admin-users', role, search, page], queryFn: () => admin.users({ role: role || undefined, q: search || undefined, page }), placeholderData: keepPreviousData })
  const act = useAdminAction(['admin-users', 'admin-stats'], 'Account updated')
  const roleLabel = { JOBSEEKER: 'Jobseeker', RECRUITER: 'Recruiter', ADMIN: 'Admin' }
  return (
    <>
      <PageHeader title="Users" />
      <PageBody>
        <form role="search" onSubmit={(e) => { e.preventDefault(); setSearch(q); setPage(1) }}>
          <label className="flex h-12 items-center gap-2 rounded-control border border-border bg-white px-3 focus-within:border-blue focus-within:ring-2 focus-within:ring-blue">
            <Search className="h-5 w-5 text-muted" aria-hidden="true" /><span className="sr-only">Search users</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" className="h-full w-full bg-transparent outline-none" />
          </label>
        </form>
        <Tabs className="mt-3" tabs={[{ value: '', label: 'All' }, { value: 'JOBSEEKER', label: 'Jobseekers' }, { value: 'RECRUITER', label: 'Recruiters' }, { value: 'ADMIN', label: 'Admins' }]} value={role} onChange={(v) => { setRole(v); setPage(1) }} />
        <div className="mt-4">
          {list.isError ? <ErrorState onRetry={list.refetch} /> : list.isLoading ? <ListSkeleton /> : list.data.results.length === 0 ? <EmptyState title="No users found" /> : (
            <Card padded={false}>
              <ul className="divide-y divide-border">
                {list.data.results.map((u) => (
                  <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{u.full_name}</p>
                      <p className="caption truncate">{u.email}{u.employer_name ? ` · ${u.employer_name}` : ''} · joined {formatDate(u.date_joined)}</p>
                    </div>
                    <Badge tone={u.role === 'ADMIN' ? 'teal' : u.role === 'RECRUITER' ? 'blue' : 'neutral'}>{roleLabel[u.role]}</Badge>
                    {!u.is_active && <Badge tone="red">Suspended</Badge>}
                    {u.role !== 'ADMIN' && (u.is_active
                      ? <Button size="sm" variant="ghost" className="text-red-text" onClick={() => setActing({ u, kind: 'suspend' })}>Suspend</Button>
                      : <Button size="sm" variant="secondary" onClick={() => act.mutate({ fn: admin.reactivate, args: [u.id] })}>Reactivate</Button>)}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {list.data && <Pagination page={page} count={list.data.count} onChange={setPage} />}
        </div>
      </PageBody>
      {acting && (
        <ReasonModal open onClose={() => { setActing(null); act.setError('') }} error={act.error} loading={act.isPending} destructive required
          title={`Suspend ${acting.u.full_name}?`} body="They can't sign in, and a recruiter's jobs leave search, until you reactivate them." label="Reason (recorded in the audit log)" confirmLabel="Suspend"
          onSubmit={(reason) => act.mutate({ fn: admin.suspend, args: [acting.u.id, reason] }, { onSuccess: () => setActing(null) })} />
      )}
    </>
  )
}

export function AdminJobs() {
  const [hidden, setHidden] = useState('')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [acting, setActing] = useState(null)
  const list = useQuery({ queryKey: ['admin-jobs', hidden, search, page], queryFn: () => admin.jobs({ is_hidden: hidden || undefined, q: search || undefined, page }), placeholderData: keepPreviousData })
  const act = useAdminAction(['admin-jobs', 'admin-stats'], 'Job updated')
  return (
    <>
      <PageHeader title="Jobs" />
      <PageBody>
        <form role="search" onSubmit={(e) => { e.preventDefault(); setSearch(q); setPage(1) }}>
          <label className="flex h-12 items-center gap-2 rounded-control border border-border bg-white px-3 focus-within:border-blue focus-within:ring-2 focus-within:ring-blue">
            <Search className="h-5 w-5 text-muted" aria-hidden="true" /><span className="sr-only">Search jobs</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title or company" className="h-full w-full bg-transparent outline-none" />
          </label>
        </form>
        <Tabs className="mt-3" tabs={[{ value: '', label: 'All' }, { value: 'true', label: 'Hidden' }]} value={hidden} onChange={(v) => { setHidden(v); setPage(1) }} />
        <div className="mt-4">
          {list.isError ? <ErrorState onRetry={list.refetch} /> : list.isLoading ? <ListSkeleton /> : list.data.results.length === 0 ? <EmptyState title="No jobs found" /> : (
            <Card padded={false}>
              <ul className="divide-y divide-border">
                {list.data.results.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1"><p className="truncate font-semibold">{j.title}</p><p className="caption truncate">{j.employer_name} · {j.status.toLowerCase()} · {j.application_count} applications</p></div>
                    {j.open_reports > 0 && <Badge tone="amber" icon={Flag}>{j.open_reports} report{j.open_reports > 1 ? 's' : ''}</Badge>}
                    {j.is_hidden ? <><Badge tone="red">Hidden</Badge><Button size="sm" variant="secondary" onClick={() => act.mutate({ fn: admin.unhide, args: [j.id] })}>Unhide</Button></>
                      : <Button size="sm" variant="ghost" className="text-red-text" onClick={() => setActing(j)}>Hide</Button>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {list.data && <Pagination page={page} count={list.data.count} onChange={setPage} />}
        </div>
      </PageBody>
      {acting && <ReasonModal open onClose={() => { setActing(null); act.setError('') }} error={act.error} loading={act.isPending} destructive required title={`Hide "${acting.title}"?`} label="Reason shown to the recruiter" confirmLabel="Hide job" onSubmit={(r) => act.mutate({ fn: admin.hide, args: [acting.id, r] }, { onSuccess: () => setActing(null) })} />}
    </>
  )
}

export function AdminCategories() {
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState('')
  const [formError, setFormError] = useState('')
  const queryClient = useQueryClient()
  const toast = useToast()
  const categories = useQuery({ queryKey: ['admin-categories'], queryFn: admin.categories })
  const createCategory = useMutation({
    mutationFn: admin.addCategory,
    onSuccess: (category) => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      setName('')
      setNameError('')
      setFormError('')
      toast(`Category "${category.name}" added`)
    },
    onError: (error) => {
      const parsed = parseError(error)
      const fieldError = parsed.fields.name || error.response?.data?.name
      setNameError(Array.isArray(fieldError) ? fieldError.join(' ') : fieldError || '')
      setFormError(fieldError ? '' : parsed.message)
    },
  })

  const submit = (event) => {
    event.preventDefault()
    const categoryName = name.trim()
    if (!categoryName) {
      setNameError('Enter a category name.')
      return
    }
    createCategory.mutate({ name: categoryName })
  }

  return (
    <>
      <PageHeader title="Job categories" subtitle="Manage the shared categories recruiters can select when posting a job." />
      <PageBody className="space-y-5">
        <Card>
          <SectionHeader title="Add a category" description="New categories become available in the job-post form." />
          <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Input
              label="Category name"
              value={name}
              onChange={(event) => { setName(event.target.value); setNameError(''); setFormError('') }}
              maxLength={80}
              error={nameError}
              required
              className="flex-1"
            />
            <Button type="submit" loading={createCategory.isPending}>Add category</Button>
          </form>
          <div className="mt-3"><FormError message={formError} /></div>
        </Card>
        <Card>
          <SectionHeader title="Existing categories" description="Categories stay available to preserve job history and search filters." />
          {categories.isError ? <ErrorState onRetry={categories.refetch} /> : categories.isLoading ? <ListSkeleton /> : categories.data.length ? (
            <ul className="divide-y divide-border">
              {categories.data.map((category) => (
                <li key={category.id} className="flex items-center gap-3 py-3">
                  <Tags className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-medium">{category.name}</span>
                  <span className="caption">{category.slug}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No categories yet" body="Add the first job category above." className="py-6" />}
        </Card>
      </PageBody>
    </>
  )
}

export function AdminAudit() {
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['admin-audit', '', page], queryFn: () => admin.audit({ page }), placeholderData: keepPreviousData })
  return (
    <>
      <PageHeader title="Audit log" subtitle="Append-only record of security and moderation actions" />
      <PageBody>
        {q.isError ? <ErrorState onRetry={q.refetch} /> : q.isLoading ? <ListSkeleton /> : (
          <>
            <div className="card hidden overflow-hidden md:block">
              <table className="w-full text-left text-[14px]">
                <thead className="border-b border-border bg-subtle text-muted"><tr><th scope="col" className="px-4 py-3 font-medium">When</th><th scope="col" className="px-4 py-3 font-medium">Action</th><th scope="col" className="px-4 py-3 font-medium">Actor</th><th scope="col" className="px-4 py-3 font-medium">Target</th><th scope="col" className="px-4 py-3 font-medium">IP</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {q.data.results.map((l) => (
                    <tr key={l.id}><td className="whitespace-nowrap px-4 py-2.5 text-muted">{formatDateTime(l.created_at)}</td><td className="whitespace-nowrap px-4 py-2.5 font-medium">{auditLabel(l.action)}</td><td className="px-4 py-2.5">{l.actor_email || 'system'}</td><td className="max-w-xs truncate px-4 py-2.5">{l.target_label}</td><td className="px-4 py-2.5 text-muted">{l.ip_address || '–'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="grid gap-2 md:hidden">
              {q.data.results.map((l) => (
                <li key={l.id} className="card p-3 text-[14px]"><p className="font-semibold">{auditLabel(l.action)}</p><p className="truncate">{l.target_label}</p><p className="caption">{l.actor_email || 'system'} · {formatDateTime(l.created_at)}</p></li>
              ))}
            </ul>
            <Pagination page={page} count={q.data.count} onChange={setPage} />
          </>
        )}
      </PageBody>
    </>
  )
}

