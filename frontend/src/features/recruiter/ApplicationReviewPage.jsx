import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRightLeft, Briefcase, CalendarPlus, Download, FileText, GraduationCap, Mail, MapPin, MessageSquare, Phone } from 'lucide-react'
import { interviews, recruiter } from '../../api/endpoints'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card, SectionHeader } from '../../components/ui/Card'
import { Avatar } from '../../components/ui/Avatar'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ApplicationTimeline, StageRail } from '../../components/ApplicationProgress'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { Textarea } from '../../components/ui/Field'
import { useToast } from '../../components/ui/Toast'
import { formatDate, formatMoney, plural } from '../../lib/format'
import { downloadFile } from '../seeker/ProfileSections'
import { MoveStageModal } from './MoveStage'
import { MatchPanel } from '../../components/Match'
import { InterviewCard } from '../../components/InterviewCard'
import { ScheduleInterviewModal } from '../interviews/ScheduleInterviewModal'

const monthYear = (d) => (d ? formatDate(d, { month: 'short', year: 'numeric' }) : 'Present')

export default function ApplicationReviewPage() {
  const { id } = useParams()
  const qc = useQueryClient()
  const toast = useToast()
  const [moveOpen, setMoveOpen] = useState(false)
  const [notes, setNotes] = useState(null)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const ivq = useQuery({ queryKey: ['interviews', 'application', id], queryFn: () => interviews.list({ application: id }) })
  const q = useQuery({ queryKey: ['recruiter-application', id], queryFn: () => recruiter.application(id) })
  useEffect(() => { if (q.data && notes === null) setNotes(q.data.recruiter_notes) }, [q.data, notes])
  useEffect(() => { if (q.data) { qc.invalidateQueries({ queryKey: ['dashboard'] }) } }, [q.data, qc])
  const saveNotes = useMutation({ mutationFn: () => recruiter.saveNotes(id, notes), onSuccess: () => toast('Notes saved') })

  if (q.isError) return (<><PageHeader title="Candidate" back /><PageBody><ErrorState message="This application could not be found." /></PageBody></>)
  if (q.isLoading) return (<><PageHeader title="Candidate" back /><PageBody><Skeleton className="h-96 rounded-card" /></PageBody></>)
  const a = q.data
  const c = a.candidate
  const history = [...a.history].reverse()
  const canSchedule = ['SHORTLISTED', 'INTERVIEW'].includes(a.status)

  return (
    <>
      <PageHeader title={a.applicant_name} subtitle={a.vacancy_title} back />
      <PageBody className="pb-28 lg:pb-4">
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <Card>
              <div className="flex items-start gap-4">
                <Avatar name={c.full_name} size={56} />
                <div className="min-w-0 flex-1">
                  <h2 className="h2">{c.full_name}</h2>
                  {c.headline && <p className="text-[15px] text-navy">{c.headline}</p>}
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-muted">
                    <li className="flex items-center gap-1"><Mail className="h-4 w-4" aria-hidden="true" /><a href={`mailto:${c.email}`} className="hover:text-blue hover:underline">{c.email}</a></li>
                    {c.phone && <li className="flex items-center gap-1"><Phone className="h-4 w-4" aria-hidden="true" /><a href={`tel:${c.phone}`} className="hover:text-blue">{c.phone}</a></li>}
                    {c.city && <li className="flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{c.city}</li>}
                  </ul>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-card-sm bg-bg p-3 text-[14px] sm:grid-cols-3">
                <div><dt className="caption">Experience</dt><dd className="font-semibold">{plural(c.years_experience, 'year')}</dd></div>
                <div><dt className="caption">Expected salary</dt><dd className="font-semibold">{c.expected_salary ? formatMoney(c.expected_salary) : 'Not stated'}</dd></div>
                <div><dt className="caption">Applied</dt><dd className="font-semibold">{formatDate(a.submitted_at)}</dd></div>
              </dl>
              {c.summary && <p className="mt-4 whitespace-pre-line text-[15px] leading-6">{c.summary}</p>}
              {c.skills.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{c.skills.map((s) => <Badge key={s} tone="blue">{s}</Badge>)}</div>}
            </Card>
            <Card>
              <SectionHeader title="CV and cover letter" />
              {a.resume.download_url ? (
                <div className="flex items-center gap-3 rounded-card-sm border border-border p-3">
                  <span className="grid h-10 w-10 place-items-center rounded-control bg-red-100 text-red"><FileText className="h-5 w-5" aria-hidden="true" /></span>
                  <p className="min-w-0 flex-1 truncate text-[14px] font-semibold">{a.resume.name}</p>
                  <Button variant="secondary" size="sm" icon={Download} onClick={() => downloadFile(a.resume.download_url, a.resume.name)}>Download</Button>
                </div>
              ) : <p className="text-[14px] text-muted">No CV is available for this application.</p>}
              <h3 className="mt-4 text-[14px] font-semibold">Cover letter</h3>
              <p className="mt-1 whitespace-pre-line text-[15px] leading-6 text-navy">{a.cover_letter || <span className="text-muted">No cover letter.</span>}</p>
            </Card>
            {c.experience.length > 0 && (
              <Card>
                <SectionHeader title="Experience" />
                <ul className="space-y-3">{c.experience.map((e) => (
                  <li key={e.id} className="flex gap-3"><Briefcase className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" /><div><p className="font-semibold">{e.job_title}, {e.company}</p><p className="caption">{monthYear(e.start_date)} – {monthYear(e.end_date)}</p>{e.description && <p className="mt-1 text-[14px]">{e.description}</p>}</div></li>
                ))}</ul>
              </Card>
            )}
            {c.education.length > 0 && (
              <Card>
                <SectionHeader title="Education" />
                <ul className="space-y-3">{c.education.map((e) => (
                  <li key={e.id} className="flex gap-3"><GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" /><div><p className="font-semibold">{e.qualification}{e.field_of_study ? `, ${e.field_of_study}` : ''}</p><p className="text-[14px]">{e.institution}</p><p className="caption">{monthYear(e.start_date)} – {monthYear(e.end_date)}{e.grade ? ` · ${e.grade}` : ''}</p></div></li>
                ))}</ul>
              </Card>
            )}
          </div>

          <div className="space-y-4">
            <Card>
              <div className="flex items-center justify-between gap-2"><h2 className="h3">Stage</h2><StatusBadge status={a.status} /></div>
              <div className="mt-3"><StageRail status={a.status} compact /></div>
              <div className="mt-4 hidden flex-col gap-2 lg:flex">
                {a.allowed_moves.length > 0 && <Button icon={ArrowRightLeft} onClick={() => setMoveOpen(true)}>Move to stage</Button>}
                {a.conversation_id && a.status !== 'WITHDRAWN' && <Button variant="secondary" icon={MessageSquare} to={`/messages/${a.conversation_id}`}>Message candidate</Button>}
              </div>
              <p className="caption mt-3"><Link to={`/recruiter/jobs/${a.vacancy_id}`} className="hover:text-blue hover:underline">Back to {a.vacancy_title} pipeline</Link></p>
            </Card>
            <Card>
              <SectionHeader title="Interviews" action={canSchedule && <Button size="sm" variant="secondary" icon={CalendarPlus} onClick={() => setScheduleOpen(true)}>Schedule</Button>} />
              {ivq.data?.results?.length ? <div className="space-y-2">{ivq.data.results.map((iv) => <InterviewCard key={iv.id} interview={iv} viewer="recruiter" />)}</div>
                : <p className="text-[14px] text-muted">{canSchedule ? 'No interview yet. Schedule a video, audio or in-person interview; the candidate is notified straight away.' : 'Interviews can be scheduled once the candidate is shortlisted.'}</p>}
            </Card>
            {a.match && <MatchPanel match={a.match} audience="recruiter" />}
            <Card>
              <SectionHeader title="Private notes" description="Only your team sees these." />
              <Textarea aria-label="Private notes" rows={4} maxLength={3000} value={notes ?? ''} onChange={(e) => setNotes(e.target.value)} />
              <Button variant="secondary" size="sm" className="mt-2" onClick={() => saveNotes.mutate()} loading={saveNotes.isPending} disabled={notes === a.recruiter_notes}>Save notes</Button>
            </Card>
            <Card>
              <SectionHeader title="History" />
              <ApplicationTimeline items={history} />
            </Card>
          </div>
        </div>
      </PageBody>
      <div className="fixed inset-x-0 bottom-16 z-30 flex gap-2 border-t border-border bg-white p-3 lg:hidden">
        {a.conversation_id && a.status !== 'WITHDRAWN' && <Button variant="secondary" icon={MessageSquare} to={`/messages/${a.conversation_id}`} aria-label="Message candidate" className="px-4" />}
        {a.allowed_moves.length > 0 ? <Button full icon={ArrowRightLeft} onClick={() => setMoveOpen(true)}>Move to stage</Button> : <p className="flex-1 self-center text-center text-[14px] text-muted">This application is final.</p>}
      </div>
      {scheduleOpen && <ScheduleInterviewModal open onClose={() => setScheduleOpen(false)} applicationId={a.id} candidateName={a.applicant_name} />}
      {moveOpen && <MoveStageModal open onClose={() => setMoveOpen(false)} applicationIds={[a.id]} allowedMoves={a.allowed_moves} />}
    </>
  )
}
