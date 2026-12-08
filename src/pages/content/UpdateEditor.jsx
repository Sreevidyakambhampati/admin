import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Bold, CalendarClock, ExternalLink, Heading2, Italic, Link2, List, Megaphone, Send, Trash2 } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { PageHeader, Tabs } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Field, FormSection, Input, Select, Textarea, Toggle } from '../../components/ui/Form'
import { Callout, ErrorState, PageLoading, StatusBadge } from '../../components/ui/Feedback'
import { ImageInput, Photo } from '../../components/ui/Media'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { useAsync } from '../../utils/useAsync'
import { useUnsavedWarning } from '../../utils/useUnsaved'
import { useAuth } from '../../auth/AuthContext'
import { updatesRepo } from '../../services/repositories'
import { UPDATE_CATEGORIES } from '../../config/constants'
import { RichText } from '../../utils/richText'
import { fmtDate, fmtDateTime, slugify } from '../../utils/format'
import { publicUrl } from '../../config/env'

const schema = z.object({
  title: z.string().trim().min(5, { error: 'Title must be at least 5 characters.' }).max(140),
  slug: z.string().trim().regex(/^[a-z0-9-]*$/, { error: 'Use lowercase letters, numbers and dashes only.' }),
  category: z.string().min(1),
  important: z.boolean(),
  imageUrl: z.string(),
  summary: z.string().trim().min(10, { error: 'Add a short summary (at least 10 characters).' }).max(240, { error: 'Keep the summary under 240 characters.' }),
  body: z.string().trim().min(20, { error: 'Write the update (at least 20 characters).' }).max(20000),
})
const empty = { title: '', slug: '', category: UPDATE_CATEGORIES[0], important: false, imageUrl: '', summary: '', body: '' }

const toLocalInput = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16) }

export default function UpdateEditor() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const { can } = useAuth()
  const bodyRef = useRef(null)
  const [view, setView] = useState('write')
  const [schedOpen, setSchedOpen] = useState(false)
  const [when, setWhen] = useState(() => toLocalInput(Date.now() + 3600000))
  const [busy, setBusy] = useState(false)
  const { status, data, error, reload, setData } = useAsync(() => (isNew ? Promise.resolve(null) : updatesRepo.get(id)), [id])
  const { register, control, handleSubmit, reset, watch, setValue, getValues, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), defaultValues: empty })
  useUnsavedWarning(isDirty && !busy)

  useEffect(() => { if (data) reset({ ...empty, ...data }) }, [data, reset])

  const save = async (values, statusPatch) => {
    setBusy(true)
    const body = { ...values, slug: values.slug || slugify(values.title), ...statusPatch }
    try {
      const saved = isNew ? await updatesRepo.create({ ...body, tone: 'scene' }) : await updatesRepo.update(id, body)
      setData(saved)
      reset({ ...empty, ...saved })
      const msg = { published: 'Update published', scheduled: `Scheduled for ${fmtDateTime(saved.publishAt)}`, draft: 'Draft saved' }[saved.status]
      toast.success(msg, saved.status !== 'draft' ? 'Export content.json from Settings → Data to refresh the public site.' : null)
      if (isNew) navigate(`/updates/${saved.id}`, { replace: true })
      return saved
    } catch (e) {
      toast.error('Could not save update', e.message)
      return null
    } finally {
      setBusy(false)
    }
  }
  const invalid = () => { setView('write'); toast.error('Please fix the highlighted fields') }

  const publishNow = handleSubmit(async (v) => {
    if (!(await confirm({ title: 'Publish this update now?', message: 'It will be listed on the Updates page after the next content export.', confirmLabel: 'Publish' }))) return
    save(v, { status: 'published', publishAt: new Date().toISOString() })
  }, invalid)

  const doSchedule = handleSubmit(async (v) => {
    const at = new Date(when)
    if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60000) { toast.error('Pick a time at least a minute in the future'); return }
    const saved = await save(v, { status: 'scheduled', publishAt: at.toISOString() })
    if (saved) setSchedOpen(false)
  }, (e) => { setSchedOpen(false); invalid(e) })

  const remove = async () => {
    if (!(await confirm({ title: 'Delete this update?', message: 'It will be removed from the website.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await updatesRepo.remove(id)
      toast.success('Update deleted')
      navigate('/updates')
    } catch (e) {
      toast.error('Could not delete', e.message)
    }
  }

  const wrapSel = (before, after = before, placeholder = 'text') => {
    const el = bodyRef.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e, value } = el
    const chosen = value.slice(s, e) || placeholder
    const next = value.slice(0, s) + before + chosen + after + value.slice(e)
    setValue('body', next, { shouldDirty: true, shouldValidate: !!errors.body })
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + before.length, s + before.length + chosen.length) })
  }
  const linePrefix = (prefix) => {
    const el = bodyRef.current
    if (!el) return
    const { selectionStart: s, value } = el
    const start = value.lastIndexOf('\n', s - 1) + 1
    setValue('body', value.slice(0, start) + prefix + value.slice(start), { shouldDirty: true })
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + prefix.length, s + prefix.length) })
  }

  const share = () => {
    const v = getValues()
    navigate('/social/publish', { state: { caption: `${v.title}\n\n${v.summary}`, mediaUrl: v.imageUrl, mediaTone: 'scene', link: publicUrl(`/updates/${v.slug || slugify(v.title)}`) } })
  }

  if (status === 'loading') return <PageLoading />
  if (!isNew && !data) return <Page><ErrorState title="Update not found" message={error?.message} onRetry={reload} /></Page>

  const v = watch()
  const readOnly = !can('editContent')
  const { ref: bodyRegRef, ...bodyReg } = register('body')

  return (
    <Page>
      <PageHeader
        crumbs={[{ label: 'Updates', to: '/updates' }, { label: isNew ? 'New update' : 'Edit' }]}
        title={isNew ? 'New update' : v.title || 'Edit update'}
        actions={<>
          {data && <StatusBadge status={data.status} />}
          {!isNew && can('deleteContent') && <Button variant="danger" icon={Trash2} onClick={remove}>Delete</Button>}
          {!isNew && can('publishSocial') && <Button icon={Megaphone} onClick={share}>Share</Button>}
          {data?.status === 'published' && publicUrl() && <Button icon={ExternalLink} href={publicUrl(`/updates/${data.slug}`)}>View</Button>}
          <Button disabled={readOnly} loading={busy} onClick={handleSubmit((x) => save(x, { status: 'draft' }), invalid)}>{data?.status === 'published' ? 'Unpublish' : 'Save draft'}</Button>
          <Button disabled={readOnly || busy} icon={CalendarClock} onClick={() => setSchedOpen(true)}>Schedule</Button>
          <Button variant="primary" icon={Send} disabled={readOnly} loading={busy} onClick={publishNow}>{data?.status === 'published' ? 'Update' : 'Publish'}</Button>
        </>}
      />
      {data?.status === 'scheduled' && <Callout tone="info" className="mb-4">Scheduled to go live on <b>{fmtDateTime(data.publishAt)}</b>. The public site shows it automatically from that time (once exported or served by the API).</Callout>}

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5">
          <FormSection>
            <div className="flex flex-col gap-4">
              <Field label="Title" htmlFor="title" error={errors.title?.message}>
                <Input id="title" className="h-11 text-[16px] font-semibold" error={errors.title} {...register('title', { onChange: (e) => { if (isNew) setValue('slug', slugify(e.target.value)) } })} />
              </Field>
              <Field label="URL slug" htmlFor="slug" error={errors.slug?.message}><Input id="slug" prefix="/updates/" error={errors.slug} {...register('slug')} /></Field>
              <Field label="Summary" htmlFor="summary" aside={`${v.summary?.length || 0}/240`} error={errors.summary?.message}><Textarea id="summary" rows={2} error={errors.summary} {...register('summary')} /></Field>
            </div>
          </FormSection>

          <section className="panel">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 pt-3">
              <Tabs className="mb-0 border-0" value={view} onChange={setView} tabs={[{ value: 'write', label: 'Write' }, { value: 'preview', label: 'Preview' }]} />
              {view === 'write' && (
                <div className="mb-2 flex gap-0.5">
                  {[[Bold, 'Bold', () => wrapSel('**')], [Italic, 'Italic', () => wrapSel('_')], [Heading2, 'Heading', () => linePrefix('## ')], [List, 'Bullet list', () => linePrefix('- ')], [Link2, 'Link', () => wrapSel('[', '](https://)', 'link text')]].map(([Icon, label, fn]) => (
                    <button key={label} type="button" onClick={fn} title={label} aria-label={label} className="rounded-md p-1.5 text-[#5E595F] hover:bg-canvas"><Icon size={15} /></button>
                  ))}
                </div>
              )}
            </div>
            <div className="p-4">
              {view === 'write' ? (
                <Field error={errors.body?.message}>
                  <Textarea rows={16} placeholder="Write the full update. Use a blank line between paragraphs." error={errors.body} ref={(el) => { bodyRegRef(el); bodyRef.current = el }} {...bodyReg} className="font-[inherit] text-[13.5px]" />
                  <p className="text-[11px] text-mute">Formatting: **bold**, _italic_, “## ” heading, “- ” list, [text](https://link). HTML is not allowed.</p>
                </Field>
              ) : (
                <article className="mx-auto max-w-[680px] py-2">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-burg uppercase">{v.category}</p>
                  <h1 className="mt-1 font-serif text-[34px] leading-tight font-semibold">{v.title || 'Untitled update'}</h1>
                  <p className="mt-1 text-[12px] text-mute">{fmtDate(data?.publishAt || new Date().toISOString())}</p>
                  {v.imageUrl && <Photo src={v.imageUrl} className="my-5 h-64 rounded-lg" />}
                  <RichText text={v.body || '_Nothing written yet._'} className="mt-5 text-[15px] leading-[1.8] text-[#2E2A2E]" />
                </article>
              )}
            </div>
          </section>
        </fieldset>

        <aside className="flex flex-col gap-5 xl:sticky xl:top-[78px] xl:self-start">
          <FormSection title="Settings">
            <fieldset disabled={readOnly} className="flex flex-col gap-4">
              <Field label="Category" htmlFor="cat"><Select id="cat" {...register('category')}>{UPDATE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <label className="flex items-center justify-between gap-3 text-[12.5px]">
                <span><b className="block">Mark as important</b><span className="text-[11.5px] text-mute">Highlighted at the top of Updates</span></span>
                <Controller control={control} name="important" render={({ field }) => <Toggle checked={field.value} onChange={field.onChange} label="Mark as important" />} />
              </label>
            </fieldset>
          </FormSection>
          <FormSection title="Featured image">
            <Controller control={control} name="imageUrl" render={({ field }) => <ImageInput value={field.value} onChange={field.onChange} previewClass="h-24 w-36" className="flex-col items-start" />} />
          </FormSection>
        </aside>
      </div>

      <Modal open={schedOpen} onClose={() => setSchedOpen(false)} size="sm" title="Schedule update" description="Choose when this update should go live on the website."
        footer={<><Button variant="ghost" onClick={() => setSchedOpen(false)}>Cancel</Button><Button variant="primary" icon={CalendarClock} loading={busy} onClick={doSchedule}>Schedule</Button></>}>
        <Field label="Publish on" htmlFor="when"><Input id="when" type="datetime-local" value={when} min={toLocalInput(Date.now())} onChange={(e) => setWhen(e.target.value)} /></Field>
        <p className="mt-2 text-[11.5px] text-mute">Time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
      </Modal>
    </Page>
  )
}
