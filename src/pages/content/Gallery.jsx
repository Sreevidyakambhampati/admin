import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2, FolderPlus, Image as ImageIcon, Loader2, Pencil, PlayCircle, Star, Trash2, Upload, Video, XCircle } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { PageHeader } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Checkbox, Field, Input, Select, Toggle } from '../../components/ui/Form'
import { Callout, EmptyState, ErrorState, PageLoading } from '../../components/ui/Feedback'
import { Photo } from '../../components/ui/Media'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { BulkAction, BulkBar, Chips, SearchBox } from '../../components/ui/Toolbar'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { albumsRepo, galleryRepo, uploadsRepo } from '../../services/repositories'
import { GALLERY_CATEGORIES } from '../../config/constants'
import { cx, fmtDate, todayIso } from '../../utils/format'
import { isLocalMode } from '../../config/env'

const itemSchema = z.object({
  title: z.string().trim().min(2, { error: 'Add a title.' }).max(120),
  category: z.string().min(1),
  date: z.string(),
  albumId: z.string(),
  alt: z.string().trim().max(200),
  featured: z.boolean(),
  videoUrl: z.union([z.literal(''), z.url({ error: 'Enter a full URL starting with https://' })]),
})

function ItemModal({ open, item, albums, video, onClose, onSaved }) {
  const toast = useToast()
  const blank = { title: '', category: video ? 'Videos' : GALLERY_CATEGORIES[0], date: todayIso(), albumId: '', alt: '', featured: false, videoUrl: '' }
  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(itemSchema), defaultValues: blank })
  useEffect(() => { if (open) reset(item ? { ...blank, ...item, albumId: item.albumId || '' } : blank) }, [open, item]) // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = async (values) => {
    if (video && !values.videoUrl) { toast.error('Add the video link'); return }
    try {
      const saved = item ? await galleryRepo.update(item.id, values) : await galleryRepo.create({ ...values, type: 'video', url: '', tone: 'dark person' })
      toast.success(item ? 'Saved' : 'Video added')
      onSaved(saved, !item)
    } catch (e) {
      toast.error('Could not save', e.message)
    }
  }
  const featured = watch('featured')
  return (
    <Modal open={open} onClose={onClose} title={item ? 'Edit media' : 'Add video link'} size="md"
      description={video && !item ? 'Link to a video on the official YouTube or Facebook page. The website shows a thumbnail that opens the link.' : undefined}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={handleSubmit(onSubmit)}>Save</Button></>}>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        {item && item.type === 'image' && <Photo src={item.url} tone={item.tone} className="h-40 rounded-lg sm:col-span-2" />}
        <Field label="Title" htmlFor="gt" error={errors.title?.message} className="sm:col-span-2"><Input id="gt" error={errors.title} {...register('title')} /></Field>
        {(video || item?.type === 'video') && <Field label="Video URL" htmlFor="gv" error={errors.videoUrl?.message} className="sm:col-span-2"><Input id="gv" placeholder="https://www.youtube.com/watch?v=…" error={errors.videoUrl} {...register('videoUrl')} /></Field>}
        <Field label="Category" htmlFor="gc"><Select id="gc" {...register('category')}>{GALLERY_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Date" htmlFor="gd"><Input id="gd" type="date" {...register('date')} /></Field>
        <Field label="Album" htmlFor="ga"><Select id="ga" {...register('albumId')}><option value="">No album</option>{albums.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
        <Field label="Featured"><div className="flex h-9 items-center gap-2"><Toggle checked={featured} onChange={(v) => setValue('featured', v, { shouldDirty: true })} label="Featured" /><span className="text-[12px] text-mute">Show larger on the Gallery page</span></div></Field>
        <Field label="Alt text" hint="describes the image for screen readers" htmlFor="galt" className="sm:col-span-2"><Input id="galt" {...register('alt')} /></Field>
      </form>
    </Modal>
  )
}

function UploadModal({ open, onClose, albums, onUploaded }) {
  const toast = useToast()
  const ref = useRef(null)
  const [queue, setQueue] = useState([])
  const [meta, setMeta] = useState({ category: GALLERY_CATEGORIES[0], albumId: '', date: todayIso() })
  const running = queue.some((q) => q.state === 'uploading' || q.state === 'waiting')
  useEffect(() => { if (open) setQueue([]) }, [open])

  const start = async (files) => {
    const list = [...files].map((f, i) => ({ key: `${Date.now()}-${i}`, file: f, name: f.name, state: 'waiting', error: '' }))
    if (!list.length) return
    setQueue((q) => [...q, ...list])
    const created = []
    for (const it of list) {
      setQueue((q) => q.map((x) => (x.key === it.key ? { ...x, state: 'uploading' } : x)))
      try {
        const { url } = await uploadsRepo.uploadImage(it.file, { maxSize: 1400 })
        const title = it.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
        const rec = await galleryRepo.create({ type: 'image', title, category: meta.category, date: meta.date, albumId: meta.albumId, url, tone: 'scene', featured: false, alt: title, videoUrl: '' })
        created.push(rec)
        setQueue((q) => q.map((x) => (x.key === it.key ? { ...x, state: 'done' } : x)))
      } catch (e) {
        setQueue((q) => q.map((x) => (x.key === it.key ? { ...x, state: 'error', error: e.message } : x)))
      }
    }
    if (created.length) {
      onUploaded(created)
      toast.success(`${created.length} ${created.length === 1 ? 'photo' : 'photos'} uploaded`)
    }
  }

  return (
    <Modal open={open} onClose={() => !running && onClose()} dismissable={!running} title="Upload photos" size="lg"
      footer={<Button variant="primary" disabled={running} onClick={onClose}>{running ? 'Uploading…' : 'Done'}</Button>}>
      {isLocalMode() && <Callout tone="warn" className="mb-4">Demo mode: photos are compressed and stored in this browser (a few MB in total). Production uploads go to the backend’s file storage.</Callout>}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Field label="Category"><Select value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value })}>{GALLERY_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Album"><Select value={meta.albumId} onChange={(e) => setMeta({ ...meta, albumId: e.target.value })}><option value="">No album</option>{albums.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
        <Field label="Date"><Input type="date" value={meta.date} onChange={(e) => setMeta({ ...meta, date: e.target.value })} /></Field>
      </div>
      <button type="button" disabled={running} onClick={() => ref.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); start(e.dataTransfer.files) }}
        className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line-2 bg-canvas px-6 py-10 text-center hover:border-maroon/40 disabled:opacity-60">
        <Upload className="text-maroon" />
        <b className="text-[13px]">Drop photos here or click to choose</b>
        <span className="text-[11.5px] text-mute">JPG, PNG or WEBP · up to 15 MB each · several at once</span>
      </button>
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { start(e.target.files); e.target.value = '' }} />
      {queue.length > 0 && (
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
          {queue.map((q) => (
            <li key={q.key} className="flex items-center gap-3 px-3 py-2 text-[12.5px]">
              {q.state === 'done' ? <CheckCircle2 size={16} className="text-ok" /> : q.state === 'error' ? <XCircle size={16} className="text-err" /> : <Loader2 size={16} className={cx('text-mute', q.state === 'uploading' && 'animate-spin')} />}
              <span className="flex-1 truncate">{q.name}</span>
              <span className={cx('text-[11.5px]', q.state === 'error' ? 'text-err' : 'text-mute')}>{q.state === 'error' ? q.error : q.state === 'done' ? 'Uploaded' : q.state === 'uploading' ? 'Uploading…' : 'Waiting'}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

export default function Gallery() {
  const toast = useToast()
  const confirm = useConfirm()
  const { can } = useAuth()
  const [params, setParams] = useSearchParams()
  const { status, data, error, reload, setData } = useAsync(() => Promise.all([galleryRepo.list(), albumsRepo.list()]).then(([items, albums]) => ({ items, albums })))
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [album, setAlbum] = useState('')
  const [sel, setSel] = useState([])
  const [edit, setEdit] = useState({ open: false, item: null, video: false })
  const [albumModal, setAlbumModal] = useState({ open: false, album: null, name: '' })
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveTo, setMoveTo] = useState('')
  const uploadOpen = params.get('upload') === '1'
  const setUploadOpen = (v) => setParams(v ? { upload: '1' } : {}, { replace: true })

  const items = useMemo(() => [...(data?.items || [])].sort((a, b) => (b.date || '').localeCompare(a.date || '')), [data])
  const list = items.filter((g) => (cat === 'All' || g.category === cat) && (!album || g.albumId === album) && `${g.title} ${g.alt}`.toLowerCase().includes(q.toLowerCase()))
  const setItems = (fn) => setData((d) => ({ ...d, items: fn(d.items) }))
  const setAlbums = (fn) => setData((d) => ({ ...d, albums: fn(d.albums) }))

  const bulkPatch = async (patch, label) => {
    try {
      await galleryRepo.updateMany(sel, patch)
      setItems((l) => l.map((g) => (sel.includes(g.id) ? { ...g, ...patch } : g)))
      toast.success(label)
      setSel([])
    } catch (e) {
      toast.error('Action failed', e.message)
    }
  }

  const removeMany = async (ids) => {
    if (!(await confirm({ title: ids.length > 1 ? `Delete ${ids.length} items?` : 'Delete this item?', message: 'They will be removed from the Gallery page.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await galleryRepo.removeMany(ids)
      setItems((l) => l.filter((g) => !ids.includes(g.id)))
      setSel([])
      toast.success('Deleted')
    } catch (e) {
      toast.error('Could not delete', e.message)
    }
  }

  const saveAlbum = async () => {
    const name = albumModal.name.trim()
    if (name.length < 2) { toast.error('Album name must be at least 2 characters'); return }
    try {
      if (albumModal.album) {
        const saved = await albumsRepo.update(albumModal.album.id, { name })
        setAlbums((a) => a.map((x) => (x.id === saved.id ? saved : x)))
      } else {
        const saved = await albumsRepo.create({ name })
        setAlbums((a) => [...a, saved])
      }
      toast.success(albumModal.album ? 'Album renamed' : 'Album created')
      setAlbumModal({ open: false, album: null, name: '' })
    } catch (e) {
      toast.error('Could not save album', e.message)
    }
  }

  const deleteAlbum = async (a) => {
    if (!(await confirm({ title: `Delete album “${a.name}”?`, message: 'Photos in it are kept and become unassigned.', confirmLabel: 'Delete album', danger: true }))) return
    try {
      const ids = items.filter((g) => g.albumId === a.id).map((g) => g.id)
      if (ids.length) await galleryRepo.updateMany(ids, { albumId: '' })
      await albumsRepo.remove(a.id)
      setData((d) => ({ albums: d.albums.filter((x) => x.id !== a.id), items: d.items.map((g) => (g.albumId === a.id ? { ...g, albumId: '' } : g)) }))
      if (album === a.id) setAlbum('')
      toast.success('Album deleted')
    } catch (e) {
      toast.error('Could not delete album', e.message)
    }
  }

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>
  const editable = can('editContent')

  return (
    <Page>
      <PageHeader title="Gallery" description="Photos and video links for the public Gallery page."
        actions={editable && <>
          <Button icon={Video} onClick={() => setEdit({ open: true, item: null, video: true })}>Add video link</Button>
          <Button variant="primary" icon={Upload} onClick={() => setUploadOpen(true)}>Upload photos</Button>
        </>} />

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <aside className="panel h-fit p-2">
          <div className="flex items-center justify-between px-2 py-1.5"><b className="text-[12px] text-mute uppercase">Albums</b>{editable && <IconButton icon={FolderPlus} label="New album" size={15} onClick={() => setAlbumModal({ open: true, album: null, name: '' })} />}</div>
          <button type="button" onClick={() => setAlbum('')} className={cx('flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[12.8px]', !album ? 'bg-soft font-semibold text-maroon' : 'hover:bg-canvas')}>All media<span className="text-[11px] text-mute">{items.length}</span></button>
          {data.albums.map((a) => (
            <div key={a.id} className={cx('group flex items-center rounded-lg', album === a.id ? 'bg-soft' : 'hover:bg-canvas')}>
              <button type="button" onClick={() => setAlbum(a.id)} className={cx('flex flex-1 items-center justify-between px-2.5 py-2 text-left text-[12.8px]', album === a.id && 'font-semibold text-maroon')}>
                <span className="truncate">{a.name}</span><span className="text-[11px] text-mute">{items.filter((g) => g.albumId === a.id).length}</span>
              </button>
              {editable && <span className="hidden pr-1 group-hover:flex">
                <IconButton icon={Pencil} label="Rename album" size={13} className="h-6 w-6" onClick={() => setAlbumModal({ open: true, album: a, name: a.name })} />
                <IconButton icon={Trash2} label="Delete album" size={13} className="h-6 w-6 text-err" onClick={() => deleteAlbum(a)} />
              </span>}
            </div>
          ))}
        </aside>

        <div className="min-w-0">
          <div className="mb-4 flex flex-col gap-2.5 md:flex-row md:items-center">
            <SearchBox value={q} onChange={setQ} placeholder="Search media" className="md:w-64" />
            <Chips options={['All', ...GALLERY_CATEGORIES]} value={cat} onChange={setCat} />
          </div>
          {list.length === 0 ? (
            <div className="panel"><EmptyState icon={ImageIcon} title={items.length ? 'No matching media' : 'The gallery is empty'} message={items.length ? 'Try another album, category or search.' : 'Upload photos to start the gallery.'}
              action={items.length ? <Button size="sm" onClick={() => { setQ(''); setCat('All'); setAlbum('') }}>Clear filters</Button> : editable && <Button size="sm" variant="primary" icon={Upload} onClick={() => setUploadOpen(true)}>Upload photos</Button>} /></div>
          ) : (
            <>
              <div className="mb-2 flex items-center gap-2 text-[12px] text-mute">
                <Checkbox label="Select all" checked={list.every((g) => sel.includes(g.id))} indeterminate={sel.length > 0 && !list.every((g) => sel.includes(g.id))} onChange={(v) => setSel(v ? list.map((g) => g.id) : [])} />
                {list.length} items
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {list.map((g) => {
                  const on = sel.includes(g.id)
                  return (
                    <figure key={g.id} className={cx('group relative overflow-hidden rounded-xl border bg-white shadow-xs', on ? 'border-maroon ring-2 ring-maroon/30' : 'border-line')}>
                      <button type="button" onClick={() => editable && setEdit({ open: true, item: g, video: false })} className="block w-full text-left" aria-label={`Edit ${g.title}`}>
                        <Photo src={g.url} tone={g.tone} alt={g.alt} className="aspect-square">
                          {g.type === 'video' && <PlayCircle size={34} className="absolute inset-0 m-auto text-white drop-shadow" />}
                        </Photo>
                      </button>
                      <span className="absolute top-2 left-2"><Checkbox label={`Select ${g.title}`} checked={on} onChange={(v) => setSel((s) => (v ? [...s, g.id] : s.filter((x) => x !== g.id)))} className={cx('bg-white', !on && 'opacity-0 group-hover:opacity-100 focus:opacity-100')} /></span>
                      {g.featured && <Star size={15} className="absolute top-2 right-2 fill-gold text-gold drop-shadow" aria-label="Featured" />}
                      <figcaption className="px-2.5 py-2">
                        <b className="block truncate text-[12px]">{g.title}</b>
                        <span className="text-[10.5px] text-mute">{g.category} · {fmtDate(g.date)}</span>
                      </figcaption>
                    </figure>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>

      <BulkBar count={sel.length} onClear={() => setSel([])}>
        {editable && <BulkAction icon={Star} onClick={() => bulkPatch({ featured: true }, 'Marked as featured')}>Feature</BulkAction>}
        {editable && <BulkAction onClick={() => bulkPatch({ featured: false }, 'Removed from featured')}>Unfeature</BulkAction>}
        {editable && <BulkAction icon={FolderPlus} onClick={() => { setMoveTo(''); setMoveOpen(true) }}>Move to album</BulkAction>}
        {can('deleteContent') && <BulkAction icon={Trash2} danger onClick={() => removeMany(sel)}>Delete</BulkAction>}
      </BulkBar>

      <UploadModal open={uploadOpen} onClose={() => setUploadOpen(false)} albums={data.albums} onUploaded={(recs) => setItems((l) => [...recs, ...l])} />
      <ItemModal open={edit.open} item={edit.item} video={edit.video} albums={data.albums} onClose={() => setEdit({ open: false, item: null, video: false })}
        onSaved={(saved, isNew) => { setItems((l) => (isNew ? [saved, ...l] : l.map((g) => (g.id === saved.id ? saved : g)))); setEdit({ open: false, item: null, video: false }) }} />
      <Modal open={albumModal.open} onClose={() => setAlbumModal({ open: false, album: null, name: '' })} size="sm" title={albumModal.album ? 'Rename album' : 'New album'}
        footer={<><Button variant="ghost" onClick={() => setAlbumModal({ open: false, album: null, name: '' })}>Cancel</Button><Button variant="primary" onClick={saveAlbum}>Save</Button></>}>
        <form onSubmit={(e) => { e.preventDefault(); saveAlbum() }}><Field label="Album name"><Input value={albumModal.name} maxLength={60} onChange={(e) => setAlbumModal((m) => ({ ...m, name: e.target.value }))} /></Field></form>
      </Modal>
      <Modal open={moveOpen} onClose={() => setMoveOpen(false)} size="sm" title={`Move ${sel.length} items`}
        footer={<><Button variant="ghost" onClick={() => setMoveOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => { setMoveOpen(false); bulkPatch({ albumId: moveTo }, moveTo ? 'Moved to album' : 'Removed from album') }}>Move</Button></>}>
        <Field label="Album"><Select value={moveTo} onChange={(e) => setMoveTo(e.target.value)}><option value="">No album</option>{data.albums.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
      </Modal>
    </Page>
  )
}
