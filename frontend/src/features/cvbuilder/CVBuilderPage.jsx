import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Download, FileCheck2, Pencil, Plus, Trash2 } from 'lucide-react'
import { cvBuilder, profile as profileApi } from '../../api/endpoints'
import { parseError } from '../../api/client'
import { PageBody, PageHeader } from '../../layouts/PageHeader'
import { Card, SectionHeader } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { FormError, Input } from '../../components/ui/Field'
import { ErrorState, Skeleton } from '../../components/ui/Feedback'
import { useToast } from '../../components/ui/Toast'
import { useT } from '../../i18n/I18nProvider'

const ACCENTS = ['#2563EB', '#0D9488', '#0B1F3A', '#7C3AED', '#B45309', '#BE123C']
const SECTIONS = ['projects', 'certifications', 'languages', 'links']
const fmtMonth = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : 'Present')

/** Editable list of {title, detail} rows for one extra CV section. */
function EntryList({ kind, items, onChange }) {
  const t = useT()
  const update = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)))
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">{t(`cv.section.${kind}`)}</h3>
        <Button variant="ghost" size="sm" icon={Plus} disabled={items.length >= 12} onClick={() => onChange([...items, { title: '', detail: '' }])}>{t('cv.add')}</Button>
      </div>
      {items.length === 0 && <p className="caption mb-2">{t(`cv.hint.${kind}`)}</p>}
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="grid gap-2 rounded-card-sm border border-border p-2.5 sm:grid-cols-[1fr_1.4fr_auto]">
            <Input aria-label={t('cv.title')} placeholder={t(`cv.ph.${kind}.title`)} value={it.title} maxLength={120} onChange={(e) => update(i, 'title', e.target.value)} />
            <Input aria-label={t('cv.detail')} placeholder={t(`cv.ph.${kind}.detail`)} value={it.detail} maxLength={400} onChange={(e) => update(i, 'detail', e.target.value)} />
            <IconButton icon={Trash2} label={t('cv.remove')} className="h-12 w-12 text-red" onClick={() => onChange(items.filter((_, j) => j !== i))} />
          </div>
        ))}
      </div>
    </div>
  )
}

function PreviewHeading({ classic, accent, children }) {
  return <h4 className={clsx('mb-1.5 mt-4 border-b pb-1 text-[12px] font-bold tracking-wide', classic && 'text-center')} style={{ color: classic ? '#111' : accent, borderColor: classic ? '#999' : accent }}>{children}</h4>
}

/** HTML preview that mirrors the PDF layout (Modern: accent left-aligned; Classic: centred, serif). */
function Preview({ p, draft }) {
  const t = useT()
  const classic = draft.template === 'CLASSIC'
  const accent = draft.accent
  const contact = [p.email, p.phone, [p.city, p.province].filter(Boolean).join(', '), ...draft.links.map((l) => l.detail || l.title)].filter(Boolean)
  const valid = (arr) => arr.filter((x) => x.title.trim())
  return (
    <div className={clsx('mx-auto aspect-[1/1.414] w-full max-w-[560px] overflow-hidden bg-white p-7 text-[11px] leading-[1.45] text-[#222] shadow-lg ring-1 ring-border', classic ? 'font-serif' : '')} aria-label={t('cv.preview')}>
      <div className={clsx(classic && 'text-center')}>
        <p className="text-[20px] font-bold" style={{ color: classic ? '#111' : accent }}>{p.first_name} {p.last_name}</p>
        {p.headline && <p className="text-[12px] text-[#444]">{p.headline}</p>}
        <p className="mt-1 text-[10px] text-[#555]">{contact.join('  |  ')}</p>
      </div>
      {p.summary && (<><PreviewHeading classic={classic} accent={accent}>{t('cv.pdf.profile')}</PreviewHeading><p>{p.summary}</p></>)}
      {p.experience.length > 0 && (<><PreviewHeading classic={classic} accent={accent}>{t('cv.pdf.experience')}</PreviewHeading>{p.experience.slice(0, 4).map((e) => (
        <div key={e.id} className="mb-1.5"><p className="flex justify-between gap-2"><b>{e.job_title}, {e.company}</b><span className="shrink-0 text-[#666]">{fmtMonth(e.start_date)} – {e.is_current ? 'Present' : fmtMonth(e.end_date)}</span></p>{e.description && <p className="line-clamp-2 text-[#444]">{e.description}</p>}</div>
      ))}</>)}
      {p.education.length > 0 && (<><PreviewHeading classic={classic} accent={accent}>{t('cv.pdf.education')}</PreviewHeading>{p.education.slice(0, 3).map((e) => (
        <p key={e.id} className="mb-1 flex justify-between gap-2"><span><b>{e.qualification}{e.field_of_study ? `, ${e.field_of_study}` : ''}</b> · {e.institution}</span><span className="shrink-0 text-[#666]">{fmtMonth(e.end_date)}</span></p>
      ))}</>)}
      {p.skills.length > 0 && (<><PreviewHeading classic={classic} accent={accent}>{t('cv.pdf.skills')}</PreviewHeading><p>{p.skills.join(' · ')}</p></>)}
      {['projects', 'certifications', 'languages'].map((k) => valid(draft[k]).length > 0 && (
        <div key={k}><PreviewHeading classic={classic} accent={accent}>{t(`cv.section.${k}`)}</PreviewHeading>{valid(draft[k]).slice(0, 4).map((x, i) => <p key={i} className="mb-0.5"><b>{x.title}</b>{x.detail ? ` – ${x.detail}` : ''}</p>)}</div>
      ))}
      {draft.references && (<><PreviewHeading classic={classic} accent={accent}>{t('cv.pdf.references')}</PreviewHeading><p>{draft.references}</p></>)}
    </div>
  )
}

export default function CVBuilderPage() {
  const t = useT()
  const qc = useQueryClient()
  const toast = useToast()
  const prof = useQuery({ queryKey: ['profile'], queryFn: profileApi.get })
  const dq = useQuery({ queryKey: ['cv-builder'], queryFn: cvBuilder.get })
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  useEffect(() => { if (dq.data && !draft) setDraft(dq.data) }, [dq.data, draft])
  const set = (k, v) => { setDraft((d) => ({ ...d, [k]: v })); setDirty(true) }
  const clean = () => ({ ...draft, ...Object.fromEntries(SECTIONS.map((k) => [k, draft[k].filter((x) => x.title.trim())])) })

  const save = useMutation({
    mutationFn: () => cvBuilder.save(clean()),
    onSuccess: (d) => { qc.setQueryData(['cv-builder'], d); setDirty(false); setError('') },
    onError: (e) => setError(parseError(e).message),
  })
  const download = useMutation({
    mutationFn: async () => { if (dirty) await save.mutateAsync(); return cvBuilder.pdf() },
    onSuccess: (blob) => {
      const href = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = href; a.download = `${prof.data.first_name}-${prof.data.last_name}-CV.pdf`.replace(/\s+/g, '-'); a.click()
      setTimeout(() => URL.revokeObjectURL(href), 1000)
    },
    onError: (e) => setError(parseError(e).message),
  })
  const keep = useMutation({
    mutationFn: async () => { if (dirty) await save.mutateAsync(); return cvBuilder.saveAsCv() },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['profile'] }); toast(t('cv.savedAsCv')) },
    onError: (e) => setError(parseError(e).message),
  })

  if (prof.isError || dq.isError) return (<><PageHeader title={t('nav.cvBuilder')} /><PageBody><ErrorState onRetry={() => { prof.refetch(); dq.refetch() }} /></PageBody></>)
  if (!prof.data || !draft) return (<><PageHeader title={t('nav.cvBuilder')} /><PageBody><Skeleton className="h-96 rounded-card" /></PageBody></>)
  const p = prof.data
  const builtCv = p.resumes.find((r) => r.built_with_builder)
  const missing = [!p.headline && 'headline', !p.summary && 'summary', !p.experience.length && 'experience', !p.education.length && 'education', !p.skills.length && 'skills'].filter(Boolean)

  return (
    <>
      <PageHeader title={t('nav.cvBuilder')} subtitle={t('cv.subtitle')} />
      <PageBody>
        <div className="grid gap-5 lg:grid-cols-[1fr_minmax(0,520px)]">
          <div className="space-y-4">
            <Card>
              <SectionHeader title={t('cv.fromProfile')} description={t('cv.fromProfileHelp')} action={<Button variant="secondary" size="sm" icon={Pencil} to="/profile">{t('cv.editProfile')}</Button>} />
              {missing.length > 0 ? (
                <p className="rounded-card-sm bg-amber-100 p-3 text-[14px] text-amber-text">{t('cv.missing', { list: missing.map((m) => t(`cv.field.${m}`)).join(', ') })}</p>
              ) : <p className="text-[14px] text-muted">{t('cv.profileComplete')}</p>}
            </Card>
            <Card>
              <SectionHeader title={t('cv.design')} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-[14px] font-medium">{t('cv.template')}</p>
                  <div className="flex gap-2">
                    {['MODERN', 'CLASSIC'].map((tp) => (
                      <button key={tp} type="button" aria-pressed={draft.template === tp} onClick={() => set('template', tp)} className={clsx('h-11 flex-1 rounded-control border px-3 text-[14px] font-medium', draft.template === tp ? 'border-blue bg-blue-100 text-blue' : 'border-border bg-white')}>{t(`cv.tpl.${tp}`)}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[14px] font-medium">{t('cv.accent')}</p>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('cv.accent')}>
                    {ACCENTS.map((c) => (
                      <button key={c} type="button" role="radio" aria-checked={draft.accent === c} aria-label={c} onClick={() => set('accent', c)} className={clsx('h-9 w-9 rounded-full ring-offset-2', draft.accent === c && 'ring-2 ring-navy')} style={{ background: c }} />
                    ))}
                  </div>
                </div>
              </div>
            </Card>
            <Card className="space-y-5">
              <SectionHeader title={t('cv.extra')} description={t('cv.extraHelp')} />
              {SECTIONS.map((k) => <EntryList key={k} kind={k} items={draft[k]} onChange={(v) => set(k, v)} />)}
              <Input label={t('cv.section.references')} value={draft.references} maxLength={300} onChange={(e) => set('references', e.target.value)} />
            </Card>
            <FormError message={error} />
            <div className="sticky bottom-20 z-10 grid grid-cols-2 gap-2 rounded-card sm:flex sm:flex-wrap bg-white/95 p-3 shadow-lg ring-1 ring-border backdrop-blur lg:bottom-4">
              <Button variant="secondary" onClick={() => save.mutate()} loading={save.isPending && !download.isPending && !keep.isPending} disabled={!dirty}>{dirty ? t('cv.saveDraft') : t('cv.saved')}</Button>
              <Button variant="secondary" icon={Download} onClick={() => download.mutate()} loading={download.isPending}>{t('cv.download')}</Button>
              <Button className="col-span-2" icon={FileCheck2} onClick={() => keep.mutate()} loading={keep.isPending}>{builtCv ? t('cv.updateCv') : t('cv.useAsCv')}</Button>
            </div>
            <p className="caption">{builtCv ? t('cv.builtNote', { name: builtCv.original_name }) : t('cv.useNote')} <Link to="/profile" className="text-blue hover:underline">{t('cv.manageCvs')}</Link></p>
          </div>
          <div className="lg:sticky lg:top-4 lg:self-start">
            <p className="mb-2 text-[14px] font-semibold">{t('cv.preview')}</p>
            <Preview p={p} draft={draft} />
            <p className="caption mt-2">{t('cv.previewNote')}</p>
          </div>
        </div>
      </PageBody>
    </>
  )
}
