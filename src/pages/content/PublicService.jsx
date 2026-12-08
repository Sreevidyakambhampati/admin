import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { PageHeader } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, Input, Select, Textarea } from '../../components/ui/Form'
import { Badge, EmptyState, ErrorState, PageLoading } from '../../components/ui/Feedback'
import { ImageInput, Photo } from '../../components/ui/Media'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { Chips, SearchBox } from '../../components/ui/Toolbar'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { servicesRepo } from '../../services/repositories'
import { SERVICE_CATEGORIES } from '../../config/constants'
import { fmtDate } from '../../utils/format'

const schema = z.object({
  title: z.string().trim().min(3, { error: 'Title is required.' }).max(120),
  category: z.string().min(1),
  date: z.string(),
  description: z.string().trim().min(10, { error: 'Add a short description (at least 10 characters).' }).max(1200),
  imageUrl: z.string(),
})
const empty = { title: '', category: SERVICE_CATEGORIES[0], date: '', description: '', imageUrl: '' }

function ServiceModal({ open, item, onClose, onSaved }) {
  const toast = useToast()
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: empty })
  useEffect(() => { if (open) reset(item ? { ...empty, ...item } : empty) }, [open, item, reset])
  const onSubmit = async (values) => {
    try {
      const saved = item ? await servicesRepo.update(item.id, values) : await servicesRepo.create({ ...values, tone: 'scene' })
      toast.success(item ? 'Initiative updated' : 'Initiative added')
      onSaved(saved, !item)
    } catch (e) {
      toast.error('Could not save', e.message)
    }
  }
  return (
    <Modal open={open} onClose={onClose} size="lg" title={item ? 'Edit initiative' : 'Add initiative'} description="Shown on the Public Service page."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={handleSubmit(onSubmit)}>{item ? 'Save changes' : 'Add initiative'}</Button></>}>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" htmlFor="st" error={errors.title?.message} className="sm:col-span-2"><Input id="st" error={errors.title} {...register('title')} /></Field>
        <Field label="Category" htmlFor="sc"><Select id="sc" {...register('category')}>{SERVICE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Date" hint="optional" htmlFor="sd"><Input id="sd" type="date" {...register('date')} /></Field>
        <Field label="Description" htmlFor="sdesc" error={errors.description?.message} className="sm:col-span-2"><Textarea id="sdesc" rows={5} error={errors.description} {...register('description')} /></Field>
        <Field label="Image" className="sm:col-span-2"><Controller control={control} name="imageUrl" render={({ field }) => <ImageInput value={field.value} onChange={field.onChange} previewClass="h-24 w-40" />} /></Field>
      </form>
    </Modal>
  )
}

export default function PublicService() {
  const toast = useToast()
  const confirm = useConfirm()
  const { can } = useAuth()
  const { status, data, error, reload, setData } = useAsync(() => servicesRepo.list())
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [modal, setModal] = useState({ open: false, item: null })

  const list = useMemo(() => (data || []).filter((s) => (cat === 'All' || s.category === cat) && `${s.title} ${s.description}`.toLowerCase().includes(q.toLowerCase())), [data, q, cat])

  const remove = async (s) => {
    if (!(await confirm({ title: `Delete “${s.title}”?`, message: 'It will be removed from the Public Service page.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await servicesRepo.remove(s.id)
      setData((d) => d.filter((x) => x.id !== s.id))
      toast.success('Initiative deleted')
    } catch (e) {
      toast.error('Could not delete', e.message)
    }
  }

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  return (
    <Page>
      <PageHeader title="Public Service" description="Initiatives and areas of work listed on the public website."
        actions={can('editContent') && <Button variant="primary" icon={Plus} onClick={() => setModal({ open: true, item: null })}>Add initiative</Button>} />
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <SearchBox value={q} onChange={setQ} placeholder="Search initiatives" className="md:w-72" />
        <Chips options={['All', ...SERVICE_CATEGORIES].map((c) => ({ value: c, label: c, count: c === 'All' ? data.length : data.filter((s) => s.category === c).length }))} value={cat} onChange={setCat} />
      </div>
      {list.length === 0 ? (
        <div className="panel"><EmptyState icon={Sparkles} title={data.length ? 'No matching initiatives' : 'No initiatives yet'} message={data.length ? 'Try another search or category.' : 'Add the first initiative to populate the Public Service page.'}
          action={data.length ? <Button size="sm" onClick={() => { setQ(''); setCat('All') }}>Clear filters</Button> : can('editContent') && <Button size="sm" variant="primary" icon={Plus} onClick={() => setModal({ open: true, item: null })}>Add initiative</Button>} /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <article key={s.id} className="panel flex flex-col overflow-hidden">
              <Photo src={s.imageUrl} tone={s.tone} className="aspect-[16/9]" />
              <div className="flex flex-1 flex-col p-4">
                <div className="mb-1.5 flex items-center justify-between gap-2"><Badge tone="gold" dot={false}>{s.category}</Badge>{s.date && <span className="text-[11px] text-mute">{fmtDate(s.date)}</span>}</div>
                <h3 className="text-[14px] font-semibold">{s.title}</h3>
                <p className="mt-1 line-clamp-3 flex-1 text-[12px] text-mute">{s.description}</p>
                <div className="mt-3 flex justify-end gap-1 border-t border-line pt-2">
                  {can('editContent') && <IconButton icon={Pencil} label="Edit" onClick={() => setModal({ open: true, item: s })} />}
                  {can('deleteContent') && <IconButton icon={Trash2} label="Delete" className="text-err" onClick={() => remove(s)} />}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <ServiceModal open={modal.open} item={modal.item} onClose={() => setModal({ open: false, item: null })}
        onSaved={(saved, isNew) => { setData((d) => (isNew ? [saved, ...d] : d.map((x) => (x.id === saved.id ? saved : x)))); setModal({ open: false, item: null }) }} />
    </Page>
  )
}
