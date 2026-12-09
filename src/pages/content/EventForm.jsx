import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ExternalLink, Megaphone, Plus, Save, Trash2, X } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { PageHeader } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, FormSection, Input, Segmented, Select, Textarea } from '../../components/ui/Form'
import { Callout, ErrorState, PageLoading } from '../../components/ui/Feedback'
import { ImageInput, Photo } from '../../components/ui/Media'
import { useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { useAsync } from '../../utils/useAsync'
import { useUnsavedWarning } from '../../utils/useUnsaved'
import { useAuth } from '../../auth/AuthContext'
import { appointmentsRepo, eventsRepo } from '../../services/repositories'
import { EVENT_CATEGORIES } from '../../config/constants'
import { dayNum, fmtDate, fmtTime, monthShort, slugify, todayIso } from '../../utils/format'
import { publicUrl } from '../../config/env'

const schema = z.object({
  title: z.string().trim().min(3, { error: 'Title is required.' }).max(120),
  slug: z.string().trim().regex(/^[a-z0-9-]*$/, { error: 'Use lowercase letters, numbers and dashes only.' }),
  category: z.string().min(1),
  status: z.enum(['draft', 'published']),
  date: z.string().min(1, { error: 'Pick a date.' }),
  startTime: z.string().min(1, { error: 'Start time is required.' }),
  endTime: z.string(),
  venue: z.string().trim().min(2, { error: 'Venue is required.' }).max(120),
  city: z.string().trim().min(2, { error: 'City is required.' }).max(60),
  mapUrl: z.union([z.literal(''), z.url({ error: 'Enter a full map link starting with https://' })]),
  posterUrl: z.string(),
  description: z.string().trim().min(20, { error: 'Describe the event in at least 20 characters.' }).max(3000),
  agenda: z.array(z.object({ time: z.string(), item: z.string().trim().min(1, { error: 'Describe this agenda item.' }) })),
  summary: z.string().trim().max(2000),
  mediaCount: z.coerce.number().int().min(0),
}).refine((v) => !v.endTime || v.endTime > v.startTime, { path: ['endTime'], error: 'End time must be after the start time.' })

const empty = { title: '', slug: '', category: EVENT_CATEGORIES[0], status: 'draft', date: '', startTime: '10:00', endTime: '', venue: '', city: '', mapUrl: '', posterUrl: '', description: '', agenda: [], summary: '', mediaCount: 0 }

export default function EventForm() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const { can } = useAuth()
  const { status, data, error, reload } = useAsync(() => (isNew ? Promise.resolve(null) : eventsRepo.get(id)), [id])
  const { register, control, handleSubmit, reset, watch, setValue, getValues, formState: { errors, isDirty, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: empty })
  const agenda = useFieldArray({ control, name: 'agenda' })
  useUnsavedWarning(isDirty && !isSubmitting)

  useEffect(() => { if (data) reset({ ...empty, ...data }) }, [data, reset])

  // Publishing an event closes that day for appointments; warn about bookings already on it.
  const watchedDate = watch('date')
  const [apptCount, setApptCount] = useState(0)
  useEffect(() => {
    setApptCount(0)
    if (!watchedDate || watchedDate < todayIso() || !can('manageAppointments')) return
    let live = true
    appointmentsRepo.onDate(watchedDate).then((r) => { if (live) setApptCount(r.count || 0) }).catch(() => {})
    return () => { live = false }
  }, [watchedDate]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (values, statusOverride) => {
    const body = { ...values, status: statusOverride || values.status, slug: values.slug || slugify(values.title) }
    try {
      const saved = isNew ? await eventsRepo.create({ ...body, tone: 'scene' }) : await eventsRepo.update(id, body)
      reset({ ...empty, ...saved })
      toast.success(body.status === 'published' ? 'Event published' : 'Event saved as draft', body.status === 'published' ? 'It will appear on the website after the next content export.' : null)
      if (isNew) navigate(`/events/${saved.id}`, { replace: true })
    } catch (e) {
      toast.error('Could not save event', e.message)
    }
  }
  const invalid = () => toast.error('Please fix the highlighted fields')

  const remove = async () => {
    if (!(await confirm({ title: 'Delete this event?', message: 'It will be removed from the website and cannot be recovered.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await eventsRepo.remove(id)
      toast.success('Event deleted')
      navigate('/events')
    } catch (e) {
      toast.error('Could not delete', e.message)
    }
  }

  const share = () => {
    const v = getValues()
    const caption = `${v.title}\n\n📅 ${fmtDate(v.date)} · ${fmtTime(v.startTime)}\n📍 ${v.venue}, ${v.city}\n\n${v.description.slice(0, 300)}`
    navigate('/social/publish', { state: { caption, mediaUrl: v.posterUrl, mediaTone: 'scene', link: publicUrl(`/events/${v.slug || slugify(v.title)}`) } })
  }

  if (status === 'loading') return <PageLoading />
  if (!isNew && !data) return <Page><ErrorState title="Event not found" message={error?.message} onRetry={reload} /></Page>

  const v = watch()
  const isPast = v.date && v.date < todayIso()
  const readOnly = !can('editContent')

  return (
    <Page>
      <PageHeader
        crumbs={[{ label: 'Events', to: '/events' }, { label: isNew ? 'New event' : v.title || 'Edit' }]}
        title={isNew ? 'New event' : 'Edit event'}
        actions={<>
          {!isNew && can('deleteContent') && <Button variant="danger" icon={Trash2} onClick={remove}>Delete</Button>}
          {!isNew && can('publishSocial') && <Button icon={Megaphone} onClick={share}>Share to social</Button>}
          {!isNew && data?.status === 'published' && publicUrl() && <Button icon={ExternalLink} href={publicUrl(`/events/${data.slug}`)}>View</Button>}
          <Button disabled={readOnly} loading={isSubmitting} onClick={handleSubmit((x) => save(x, 'draft'), invalid)}>Save draft</Button>
          <Button variant="primary" icon={Save} disabled={readOnly} loading={isSubmitting} onClick={handleSubmit((x) => save(x, 'published'), invalid)}>{data?.status === 'published' ? 'Update' : 'Publish'}</Button>
        </>}
      />
      <form noValidate onSubmit={handleSubmit((x) => save(x), invalid)} className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5">
          <FormSection title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" htmlFor="title" error={errors.title?.message} className="sm:col-span-2">
                <Input id="title" error={errors.title} {...register('title', { onChange: (e) => { if (isNew) setValue('slug', slugify(e.target.value)) } })} />
              </Field>
              <Field label="URL slug" htmlFor="slug" error={errors.slug?.message} className="sm:col-span-2"><Input id="slug" prefix="/events/" error={errors.slug} {...register('slug')} /></Field>
              <Field label="Category" htmlFor="cat"><Select id="cat" {...register('category')}>{EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Visibility">
                <Controller control={control} name="status" render={({ field }) => <Segmented value={field.value} onChange={field.onChange} options={[{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }]} />} />
              </Field>
              <Field label="Description" htmlFor="desc" error={errors.description?.message} className="sm:col-span-2"><Textarea id="desc" rows={5} error={errors.description} {...register('description')} /></Field>
            </div>
          </FormSection>

          <FormSection title="Date, time & place">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Date" htmlFor="date" error={errors.date?.message}><Input id="date" type="date" error={errors.date} {...register('date')} /></Field>
              <Field label="Starts" htmlFor="st" error={errors.startTime?.message}><Input id="st" type="time" error={errors.startTime} {...register('startTime')} /></Field>
              <Field label="Ends" hint="optional" htmlFor="et" error={errors.endTime?.message}><Input id="et" type="time" error={errors.endTime} {...register('endTime')} /></Field>
              <Field label="Venue" htmlFor="venue" error={errors.venue?.message}><Input id="venue" error={errors.venue} {...register('venue')} /></Field>
              <Field label="City" htmlFor="city" error={errors.city?.message}><Input id="city" error={errors.city} {...register('city')} /></Field>
              <Field label="Map link" hint="optional" htmlFor="map" error={errors.mapUrl?.message}><Input id="map" placeholder="https://maps.google.com/…" error={errors.mapUrl} {...register('mapUrl')} /></Field>
            </div>
            {apptCount > 0 && (
              <Callout tone="warn" className="mt-4">
                {apptCount} appointment{apptCount > 1 ? 's are' : ' is'} booked on {fmtDate(watchedDate)}. Once this event is published, the day closes for new bookings and existing ones are flagged as conflicts in <a href="/appointments" className="font-semibold underline">Appointments</a> so the team can reschedule them.
              </Callout>
            )}
          </FormSection>

          <FormSection title="Agenda" description="Optional. Shown as a timeline on the event page.">
            <div className="flex flex-col gap-2">
              {agenda.fields.map((f, i) => (
                <div key={f.id} className="flex items-start gap-2">
                  <Input type="time" className="w-32 flex-none" aria-label="Time" {...register(`agenda.${i}.time`)} />
                  <div className="flex-1"><Input placeholder="What happens" aria-label="Agenda item" error={errors.agenda?.[i]?.item} {...register(`agenda.${i}.item`)} /></div>
                  <IconButton icon={X} label="Remove agenda item" onClick={() => agenda.remove(i)} />
                </div>
              ))}
            </div>
            <Button size="sm" icon={Plus} className="mt-3" onClick={() => agenda.append({ time: '', item: '' })}>Add agenda item</Button>
          </FormSection>

          {(isPast || v.summary) && (
            <FormSection title="After the event" description="A short recap shown on the past event page.">
              <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
                <Field label="Summary" htmlFor="sum"><Textarea id="sum" rows={4} {...register('summary')} /></Field>
                <Field label="Photos in gallery" htmlFor="mc"><Input id="mc" type="number" min="0" {...register('mediaCount')} /></Field>
              </div>
            </FormSection>
          )}
        </fieldset>

        <aside className="flex flex-col gap-5 xl:sticky xl:top-[78px] xl:self-start">
          <FormSection title="Poster">
            <Controller control={control} name="posterUrl" render={({ field }) => <ImageInput value={field.value} onChange={field.onChange} previewClass="h-24 w-24" className="flex-col items-start" />} />
          </FormSection>
          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-[0.12em] text-mute uppercase">Card preview</p>
            <article className="overflow-hidden rounded-xl border border-line bg-white shadow-xs">
              <Photo src={v.posterUrl} tone={data?.tone || 'scene'} className="aspect-[16/10]">
                <span className="absolute top-3 left-3 flex flex-col items-center rounded-lg bg-white px-2.5 py-1 leading-none shadow-xs"><span className="text-[10px] font-bold text-burg">{monthShort(v.date) || 'MON'}</span><span className="font-serif text-[22px] font-semibold">{dayNum(v.date)}</span></span>
              </Photo>
              <div className="p-4">
                <p className="text-[10.5px] font-semibold tracking-[0.14em] text-burg uppercase">{v.category}</p>
                <h3 className="font-serif text-[20px] leading-tight font-semibold">{v.title || 'Event title'}</h3>
                <p className="mt-1 text-[11.5px] text-mute">{fmtTime(v.startTime)} · {v.venue || 'Venue'}{v.city && `, ${v.city}`}</p>
              </div>
            </article>
          </div>
        </aside>
      </form>
    </Page>
  )
}
