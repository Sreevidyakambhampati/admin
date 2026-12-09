import { useEffect, useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowDown, ArrowUp, Pencil, Plus, Route as RouteIcon, Save, Trash2 } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Card, CardHeader, PageHeader, Tabs } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, FormSection, Input, Select, Textarea } from '../../components/ui/Form'
import { Badge, EmptyState, ErrorState, LoadingRows } from '../../components/ui/Feedback'
import { ImageInput, Photo } from '../../components/ui/Media'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { useAsync } from '../../utils/useAsync'
import { useUnsavedWarning } from '../../utils/useUnsaved'
import { useAuth } from '../../auth/AuthContext'
import { journeyRepo, profileRepo } from '../../services/repositories'
import { JOURNEY_CATEGORIES } from '../../config/constants'

const aboutSchema = z.object({
  background: z.string().trim().max(3000),
  legacy: z.string().trim().max(3000),
  journey: z.string().trim().max(3000),
  commitment: z.string().trim().max(1500),
  backgroundImage: z.string(),
  legacyImage: z.string(),
  journeyImage: z.string(),
  values: z.array(z.object({ title: z.string().trim().min(1, { error: 'Title is required.' }).max(40), text: z.string().trim().max(240) })).max(6),
})

function AboutForm() {
  const toast = useToast()
  const { can } = useAuth()
  const { status, data, error, reload, setData } = useAsync(() => profileRepo.get())
  const { register, control, handleSubmit, reset, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(aboutSchema),
    defaultValues: { background: '', legacy: '', journey: '', commitment: '', backgroundImage: '', legacyImage: '', journeyImage: '', values: [] },
  })
  const values = useFieldArray({ control, name: 'values' })
  useUnsavedWarning(isDirty)
  useEffect(() => { if (data) reset({ ...{ background: '', legacy: '', journey: '', commitment: '', backgroundImage: '', legacyImage: '', journeyImage: '', values: [] }, ...data.about }) }, [data, reset])

  if (status === 'loading') return <LoadingRows />
  if (!data) return <ErrorState message={error?.message} onRetry={reload} />

  const onSubmit = async (about) => {
    try {
      setData(await profileRepo.update({ about }))
      toast.success('About page saved')
    } catch (e) {
      toast.error('Could not save', e.message)
    }
  }

  const sections = [
    ['background', 'Personal background', 'warm person'],
    ['legacy', 'Family legacy', 'dark person'],
    ['journey', 'Journey into public life', 'scene'],
    ['commitment', 'Commitment statement'],
  ]

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <fieldset disabled={!can('editContent')} className="flex flex-col gap-5">
        <FormSection title="About page sections" description="Write only verified facts. Leave a section empty to hide it. Blank lines start new paragraphs.">
          <div className="flex flex-col gap-4">
            {sections.map(([k, label, tone]) => (
              <div key={k} className={tone ? 'grid gap-3 sm:grid-cols-[1fr_200px]' : ''}>
                <Field label={label} htmlFor={k} error={errors[k]?.message}><Textarea id={k} rows={4} {...register(k)} /></Field>
                {tone && <Field label="Section image"><Controller control={control} name={`${k}Image`} render={({ field }) => <ImageInput value={field.value} onChange={field.onChange} tone={tone} previewClass="h-24" />} /></Field>}
              </div>
            ))}
          </div>
        </FormSection>
        <FormSection title="Values" description="Short principles shown as cards (up to 6).">
          <div className="grid gap-3 md:grid-cols-2">
            {values.fields.map((f, i) => (
              <div key={f.id} className="flex flex-col gap-2 rounded-lg border border-line p-3">
                <div className="flex gap-2">
                  <Input placeholder="Title" error={errors.values?.[i]?.title} {...register(`values.${i}.title`)} />
                  <IconButton icon={Trash2} label="Remove value" onClick={() => values.remove(i)} className="text-err" />
                </div>
                <Textarea rows={2} placeholder="Description" {...register(`values.${i}.text`)} />
              </div>
            ))}
          </div>
          {values.fields.length < 6 && <Button size="sm" icon={Plus} className="mt-3" onClick={() => values.append({ title: '', text: '' })}>Add value</Button>}
        </FormSection>
        <div className="flex justify-end gap-2">
          <Button onClick={() => reset()} disabled={!isDirty}>Discard</Button>
          <Button type="submit" variant="primary" icon={Save} loading={isSubmitting} disabled={!isDirty}>Save about page</Button>
        </div>
      </fieldset>
    </form>
  )
}

const itemSchema = z.object({
  year: z.string().trim().min(1, { error: 'Year or period is required.' }).max(20),
  category: z.string().min(1),
  title: z.string().trim().min(3, { error: 'Title is required.' }).max(120),
  description: z.string().trim().max(800),
  imageUrl: z.string(),
  relatedLabel: z.string().trim().max(60),
  relatedUrl: z.union([z.literal(''), z.url({ error: 'Enter a full URL starting with https://' })]),
})
const emptyItem = { year: '', category: JOURNEY_CATEGORIES[0], title: '', description: '', imageUrl: '', relatedLabel: '', relatedUrl: '' }

function MilestoneModal({ open, item, onClose, onSaved }) {
  const toast = useToast()
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(itemSchema), defaultValues: emptyItem })
  useEffect(() => { if (open) reset(item ? { ...emptyItem, ...item } : emptyItem) }, [open, item, reset])

  const onSubmit = async (values) => {
    try {
      const saved = item ? await journeyRepo.update(item.id, values) : await journeyRepo.create({ ...values, tone: 'warm scene', order: 999 })
      toast.success(item ? 'Milestone updated' : 'Milestone added')
      onSaved(saved)
    } catch (e) {
      toast.error('Could not save milestone', e.message)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={item ? 'Edit milestone' : 'Add milestone'} size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={handleSubmit(onSubmit)}>{item ? 'Save changes' : 'Add milestone'}</Button></>}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Year or period" htmlFor="year" error={errors.year?.message}><Input id="year" placeholder="e.g. 2019 or 2015–2018" error={errors.year} {...register('year')} /></Field>
        <Field label="Category" htmlFor="jcat"><Select id="jcat" {...register('category')}>{JOURNEY_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Title" htmlFor="jtitle" error={errors.title?.message} className="sm:col-span-2"><Input id="jtitle" error={errors.title} {...register('title')} /></Field>
        <Field label="Description" htmlFor="jdesc" className="sm:col-span-2"><Textarea id="jdesc" rows={4} {...register('description')} /></Field>
        <Field label="Image" className="sm:col-span-2"><Controller control={control} name="imageUrl" render={({ field }) => <ImageInput value={field.value} onChange={field.onChange} tone="warm scene" previewClass="h-20 w-32" />} /></Field>
        <Field label="Related link label" hint="optional" htmlFor="rl"><Input id="rl" {...register('relatedLabel')} /></Field>
        <Field label="Related link URL" hint="optional" htmlFor="ru" error={errors.relatedUrl?.message}><Input id="ru" placeholder="https://" error={errors.relatedUrl} {...register('relatedUrl')} /></Field>
      </form>
    </Modal>
  )
}

function Timeline() {
  const toast = useToast()
  const confirm = useConfirm()
  const { can } = useAuth()
  const { status, data, error, reload, setData } = useAsync(() => journeyRepo.list().then((l) => [...l].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))))
  const [modal, setModal] = useState({ open: false, item: null })
  const [busy, setBusy] = useState(false)

  const move = async (i, dir) => {
    const next = [...data]
    const [x] = next.splice(i, 1)
    next.splice(i + dir, 0, x)
    const ordered = next.map((it, idx) => ({ ...it, order: idx + 1 }))
    const prev = data
    setData(ordered)
    setBusy(true)
    try {
      await journeyRepo.replaceAll(ordered)
    } catch (e) {
      setData(prev)
      toast.error('Could not reorder', e.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (item) => {
    if (!(await confirm({ title: `Delete “${item.title}”?`, message: 'The milestone will be removed from the Journey page.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await journeyRepo.remove(item.id)
      setData((d) => d.filter((x) => x.id !== item.id))
      toast.success('Milestone deleted')
    } catch (e) {
      toast.error('Could not delete', e.message)
    }
  }

  return (
    <Card>
      <CardHeader title="Journey timeline" action={can('editContent') && <Button size="sm" variant="primary" icon={Plus} onClick={() => setModal({ open: true, item: null })}>Add milestone</Button>} />
      {status === 'loading' && <LoadingRows />}
      {status === 'error' && !data && <ErrorState message={error.message} onRetry={reload} />}
      {data && data.length === 0 && <EmptyState icon={RouteIcon} title="No milestones yet" message="Add verified milestones to build the Journey page." />}
      {data && data.length > 0 && (
        <ol className="divide-y divide-line">
          {data.map((m, i) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex flex-col">
                <IconButton icon={ArrowUp} label="Move up" size={14} className="h-6 w-6" disabled={i === 0 || busy || !can('editContent')} onClick={() => move(i, -1)} />
                <IconButton icon={ArrowDown} label="Move down" size={14} className="h-6 w-6" disabled={i === data.length - 1 || busy || !can('editContent')} onClick={() => move(i, 1)} />
              </div>
              <Photo src={m.imageUrl} tone={m.tone} className="h-12 w-16 flex-none rounded-md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><b className="font-serif text-[17px] text-maroon">{m.year}</b><Badge tone="gold" dot={false}>{m.category}</Badge></div>
                <p className="truncate text-[12.8px] font-semibold">{m.title}</p>
                <p className="truncate text-[11.5px] text-mute">{m.description}</p>
              </div>
              {can('editContent') && <IconButton icon={Pencil} label="Edit" onClick={() => setModal({ open: true, item: m })} />}
              {can('deleteContent') && <IconButton icon={Trash2} label="Delete" className="text-err" onClick={() => remove(m)} />}
            </li>
          ))}
        </ol>
      )}
      <MilestoneModal
        open={modal.open}
        item={modal.item}
        onClose={() => setModal({ open: false, item: null })}
        onSaved={(saved) => {
          setData((d) => (modal.item ? d.map((x) => (x.id === saved.id ? saved : x)) : [...d, saved]))
          setModal({ open: false, item: null })
        }}
      />
    </Card>
  )
}

export default function AboutJourney() {
  const [tab, setTab] = useState('journey')
  return (
    <Page className="max-w-[1000px]">
      <PageHeader title="About & Journey" description="Biography sections for the About page and the milestones on the Journey timeline." />
      <Tabs tabs={[{ value: 'journey', label: 'Journey timeline' }, { value: 'about', label: 'About page' }]} value={tab} onChange={setTab} />
      {tab === 'journey' ? <Timeline /> : <AboutForm />}
    </Page>
  )
}

