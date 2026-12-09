import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AlertTriangle, Archive, ArrowLeft, CheckCircle2, Clock, Copy, Flag, Inbox, Mail, MessageCircle, Download, Paperclip, Phone, Plus, Send, UserRound,
} from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Avatar, PageHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Field, Input, Select, Textarea } from '../../components/ui/Form'
import { Badge, Callout, EmptyState, ErrorState, LoadingRows, PageLoading, StatusBadge, statusLabel } from '../../components/ui/Feedback'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { SearchBox } from '../../components/ui/Toolbar'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { useBadges } from '../../context/BadgeContext'
import { adminsRepo, enquiriesRepo } from '../../services/repositories'
import { DISTRICTS, ENQUIRY_PURPOSES, ENQUIRY_STATUSES } from '../../config/constants'
import { isLocalMode } from '../../config/env'
import { cx, digitsOnly, fmtDateTime, isOverdue, relTime } from '../../utils/format'

const FOLDERS = [
  { key: 'open', label: 'Open', test: (q) => ['new', 'pending', 'in_progress'].includes(q.status) },
  { key: 'new', label: 'New', test: (q) => q.status === 'new' },
  { key: 'mine', label: 'Assigned to me', test: (q, me) => q.assignedTo === me && q.status !== 'archived' },
  { key: 'overdue', label: 'Overdue (72h+)', test: (q) => isOverdue(q) },
  { key: 'in_progress', label: 'In progress', test: (q) => q.status === 'in_progress' },
  { key: 'resolved', label: 'Resolved', test: (q) => q.status === 'resolved' },
  { key: 'archived', label: 'Archived', test: (q) => q.status === 'archived' },
  { key: 'all', label: 'All', test: () => true },
]

const newSchema = z.object({
  name: z.string().trim().min(2, { error: 'Name is required.' }).max(80),
  mobile: z.string().trim().regex(/^\+?[\d\s-]{10,16}$/, { error: 'Enter a valid mobile number.' }),
  email: z.union([z.literal(''), z.email({ error: 'Enter a valid email or leave it empty.' })]),
  district: z.string().min(1, { error: 'Choose a district.' }),
  purpose: z.string().min(1),
  subject: z.string().trim().min(4, { error: 'Subject is required.' }).max(140),
  message: z.string().trim().min(10, { error: 'Describe the request (at least 10 characters).' }).max(4000),
  priority: z.enum(['normal', 'high']),
})

function NewEnquiryModal({ open, onClose, onCreated }) {
  const toast = useToast()
  const blank = { name: '', mobile: '', email: '', district: '', purpose: ENQUIRY_PURPOSES[0], subject: '', message: '', priority: 'normal' }
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(newSchema), defaultValues: blank })
  useEffect(() => { if (open) reset(blank) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const onSubmit = async (v) => {
    try {
      const rec = await enquiriesRepo.create({ ...v, assignedTo: '', attachmentName: '' })
      toast.success(`Enquiry ${rec.ref} logged`)
      onCreated(rec)
    } catch (e) {
      toast.error('Could not log enquiry', e.message)
    }
  }
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Log an enquiry" description="For requests received by phone, letter or in person."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={handleSubmit(onSubmit)}>Log enquiry</Button></>}>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="nn" error={errors.name?.message}><Input id="nn" error={errors.name} {...register('name')} /></Field>
        <Field label="Mobile" htmlFor="nm" error={errors.mobile?.message}><Input id="nm" error={errors.mobile} placeholder="+91" {...register('mobile')} /></Field>
        <Field label="Email" hint="optional" htmlFor="ne" error={errors.email?.message}><Input id="ne" error={errors.email} {...register('email')} /></Field>
        <Field label="District" htmlFor="nd" error={errors.district?.message}><Select id="nd" error={errors.district} {...register('district')}><option value="">Choose…</option>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</Select></Field>
        <Field label="Purpose" htmlFor="np"><Select id="np" {...register('purpose')}>{ENQUIRY_PURPOSES.map((d) => <option key={d}>{d}</option>)}</Select></Field>
        <Field label="Priority" htmlFor="npr"><Select id="npr" {...register('priority')}><option value="normal">Normal</option><option value="high">High</option></Select></Field>
        <Field label="Subject" htmlFor="ns" error={errors.subject?.message} className="sm:col-span-2"><Input id="ns" error={errors.subject} {...register('subject')} /></Field>
        <Field label="Message" htmlFor="nmsg" error={errors.message?.message} className="sm:col-span-2"><Textarea id="nmsg" rows={5} error={errors.message} {...register('message')} /></Field>
      </form>
    </Modal>
  )
}

function Detail({ id, admins, onChanged, onBack }) {
  const toast = useToast()
  const confirm = useConfirm()
  const { user } = useAuth()
  const { status, data: q, error, reload, setData } = useAsync(() => enquiriesRepo.get(id), [id])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const adminName = (aid) => admins.find((a) => a.id === aid)?.name || 'Unassigned'

  useEffect(() => {
    // Opening a new enquiry moves it to Pending so the team knows someone has seen it.
    if (q?.status === 'new') {
      enquiriesRepo.change(q.id, { status: 'pending' }, `Opened by ${user.name}`).then((u) => { setData(u); onChanged(u) }).catch(() => {})
    }
  }, [q?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'loading' && !q) return <LoadingRows rows={6} />
  if (!q) return <ErrorState title="Enquiry not found" message={error?.message} onRetry={reload} />

  const change = async (patch, text, success) => {
    setBusy(true)
    try {
      const u = await enquiriesRepo.change(q.id, patch, text)
      setData(u)
      onChanged(u)
      if (success) toast.success(success)
    } catch (e) {
      toast.error('Could not update', e.message)
    } finally {
      setBusy(false)
    }
  }

  const addNote = async (e) => {
    e.preventDefault()
    if (!note.trim()) return
    setBusy(true)
    try {
      const u = await enquiriesRepo.addNote(q.id, note.trim(), user.name)
      setData(u)
      onChanged(u)
      setNote('')
      toast.success('Note added')
    } catch (err) {
      toast.error('Could not add note', err.message)
    } finally {
      setBusy(false)
    }
  }

  const archive = async () => {
    if (!(await confirm({ title: 'Archive this enquiry?', message: 'It moves to the Archived folder. You can restore it later.', confirmLabel: 'Archive' }))) return
    change({ status: 'archived' }, `Archived by ${user.name}`, 'Enquiry archived')
  }

  const copyRef = async () => {
    try { await navigator.clipboard.writeText(q.ref); toast.info('Reference copied') } catch { toast.error('Copy failed') }
  }

  const wa = digitsOnly(q.mobile)
  const timeline = [...(q.activity || []).map((a) => ({ ...a, kind: 'activity' })), ...(q.notes || []).map((n) => ({ ...n, kind: 'note' }))].sort((a, b) => a.at.localeCompare(b.at))

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-5 py-4">
        <button type="button" onClick={onBack} className="mb-3 flex items-center gap-1.5 text-[12px] font-semibold text-mute lg:hidden"><ArrowLeft size={14} />All enquiries</button>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={copyRef} className="flex items-center gap-1 font-mono text-[11.5px] text-mute hover:text-maroon" title="Copy reference">{q.ref}<Copy size={11} /></button>
          <StatusBadge status={q.status} />
          {q.priority === 'high' && <Badge tone="err">High priority</Badge>}
          {isOverdue(q) && <Badge tone="warn">Overdue</Badge>}
        </div>
        <h2 className="mt-1.5 text-[18px] leading-snug font-semibold">{q.subject}</h2>
        <p className="text-[12px] text-mute">{q.purpose} · received {fmtDateTime(q.createdAt)}</p>
      </div>

      <div className="scroll-thin flex-1 overflow-y-auto">
        <div className="grid gap-3 border-b border-line px-5 py-4 sm:grid-cols-3">
          <Field label="Status">
            <Select value={q.status} disabled={busy} onChange={(e) => change({ status: e.target.value }, `Status changed to ${statusLabel(e.target.value)} by ${user.name}`, 'Status updated')}>
              {ENQUIRY_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
            </Select>
          </Field>
          <Field label="Assigned to">
            <Select value={q.assignedTo || ''} disabled={busy} onChange={(e) => change({ assignedTo: e.target.value }, `Assigned to ${adminName(e.target.value)} by ${user.name}`, 'Assignment updated')}>
              <option value="">Unassigned</option>
              {admins.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={q.priority || 'normal'} disabled={busy} onChange={(e) => change({ priority: e.target.value }, `Priority set to ${e.target.value} by ${user.name}`, 'Priority updated')}>
              <option value="normal">Normal</option><option value="high">High</option>
            </Select>
          </Field>
        </div>

        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <Avatar name={q.name} />
          <div className="min-w-0 flex-1">
            <b className="block text-[13px]">{q.name}</b>
            <span className="text-[12px] text-mute">{q.district} · {q.mobile}{q.email && ` · ${q.email}`}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" icon={Phone} href={`tel:${q.mobile.replace(/\s/g, '')}`}>Call</Button>
            <Button size="sm" icon={MessageCircle} href={`https://wa.me/${wa}?text=${encodeURIComponent(`Namaskaram ${q.name}, this is regarding your enquiry ${q.ref}.`)}`}>WhatsApp</Button>
            {q.email && <Button size="sm" icon={Mail} href={`mailto:${q.email}?subject=${encodeURIComponent(`Re: ${q.subject} [${q.ref}]`)}`}>Email</Button>}
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="text-[13.5px] leading-relaxed whitespace-pre-line text-[#2E2A2E]">{q.message}</p>
          {q.attachmentName && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[12px]">
              <Paperclip size={14} className="text-mute" /><span className="flex-1 truncate">{q.attachmentName}</span>
              {isLocalMode()
                ? <span className="text-[11px] text-mute">Demo mode keeps only the file name</span>
                : <Button size="sm" icon={Download} onClick={() => enquiriesRepo.downloadAttachment(q).catch((e) => toast.error('Download failed', e.message))}>Download</Button>}
            </div>
          )}
        </div>

        <div className="border-t border-line px-5 py-4">
          <b className="mb-3 block text-[12px] tracking-wide text-mute uppercase">Notes & activity</b>
          <ol className="relative flex flex-col gap-3 border-l border-line pl-4">
            {timeline.map((t, i) => (
              <li key={i} className="relative">
                <span className={cx('absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-white', t.kind === 'note' ? 'bg-gold' : 'bg-line-2')} />
                {t.kind === 'note' ? (
                  <div className="rounded-lg bg-[#FFFBF2] px-3 py-2 text-[12.5px]"><b>{t.author}</b> <span className="text-[11px] text-mute">· {relTime(t.at)}</span><p className="mt-0.5 whitespace-pre-line">{t.text}</p></div>
                ) : (
                  <p className="text-[12px] text-mute">{t.text} <span className="text-faint">· {relTime(t.at)}</span></p>
                )}
              </li>
            ))}
          </ol>
          <form onSubmit={addNote} className="mt-4 flex flex-col gap-2">
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an internal note (not visible to the sender)" maxLength={2000} />
            <div className="flex justify-end"><Button type="submit" size="sm" icon={Send} loading={busy} disabled={!note.trim()}>Add note</Button></div>
          </form>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-[#FCFBFB] px-5 py-3">
        {q.status !== 'archived' ? <Button icon={Archive} onClick={archive} disabled={busy}>Archive</Button> : <Button onClick={() => change({ status: 'pending' }, `Restored by ${user.name}`, 'Enquiry restored')} disabled={busy}>Restore</Button>}
        {q.status !== 'resolved' && q.status !== 'archived' && <Button variant="primary" icon={CheckCircle2} loading={busy} onClick={() => change({ status: 'resolved' }, `Marked resolved by ${user.name}`, 'Marked as resolved')}>Mark resolved</Button>}
      </div>
    </div>
  )
}

export default function Enquiries() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { user } = useAuth()
  const { refresh } = useBadges()
  const folder = params.get('folder') || 'open'
  const purpose = params.get('purpose') || ''
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('newest')
  const { status, data, error, reload, setData } = useAsync(() => Promise.all([enquiriesRepo.list(), adminsRepo.list()]).then(([items, admins]) => ({ items, admins })))

  const setParam = (k, v) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v); else next.delete(k)
    setParams(next, { replace: true })
  }

  const items = useMemo(() => data?.items || [], [data])
  const counts = useMemo(() => Object.fromEntries(FOLDERS.map((f) => [f.key, items.filter((x) => f.test(x, user.id)).length])), [items, user.id])
  const list = useMemo(() => {
    const f = FOLDERS.find((x) => x.key === folder) || FOLDERS[0]
    const term = q.trim().toLowerCase()
    return items
      .filter((x) => f.test(x, user.id) && (!purpose || x.purpose === purpose) && (!term || `${x.name} ${x.subject} ${x.ref} ${x.mobile} ${x.district} ${x.message}`.toLowerCase().includes(term)))
      .sort((a, b) => (sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt) : sort === 'priority' ? (b.priority === 'high') - (a.priority === 'high') || b.createdAt.localeCompare(a.createdAt) : b.createdAt.localeCompare(a.createdAt)))
  }, [items, folder, purpose, q, sort, user.id])

  const onChanged = (u) => { setData((d) => ({ ...d, items: d.items.map((x) => (x.id === u.id ? u : x)) })); refresh() }

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const keepQuery = params.toString() ? `?${params.toString()}` : ''

  return (
    <Page className="max-w-none">
      <PageHeader title="Enquiries" description="Messages from the public Connect form and requests logged by the team."
        actions={<Button variant="primary" icon={Plus} onClick={() => setParam('new', '1')}>Log enquiry</Button>} />

      <div className="panel grid min-h-[calc(100dvh-210px)] overflow-hidden lg:grid-cols-[200px_340px_1fr]">
        <nav aria-label="Folders" className={cx('border-r border-line p-2', id ? 'hidden lg:block' : 'hidden lg:block')}>
          {FOLDERS.map((f) => (
            <button key={f.key} type="button" onClick={() => setParam('folder', f.key === 'open' ? '' : f.key)} className={cx('flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[12.8px]', folder === f.key ? 'bg-soft font-semibold text-maroon' : 'text-[#4A454B] hover:bg-canvas')}>
              <span className="flex items-center gap-2">{f.key === 'overdue' && <AlertTriangle size={13} className="text-warn" />}{f.key === 'mine' && <UserRound size={13} />}{f.label}</span>
              <span className="text-[11px] text-mute">{counts[f.key]}</span>
            </button>
          ))}
          <div className="mt-3 border-t border-line px-1 pt-3">
            <label className="mb-1 block px-1.5 text-[11px] font-semibold text-mute uppercase" htmlFor="pf">Purpose</label>
            <Select id="pf" value={purpose} onChange={(e) => setParam('purpose', e.target.value)}><option value="">All purposes</option>{ENQUIRY_PURPOSES.map((p) => <option key={p}>{p}</option>)}</Select>
          </div>
        </nav>

        <section className={cx('flex min-w-0 flex-col border-r border-line', id && 'hidden lg:flex')}>
          <div className="flex flex-col gap-2 border-b border-line p-3">
            <SearchBox value={q} onChange={setQ} placeholder="Name, subject, ref, mobile" />
            <div className="flex gap-2 lg:hidden">
              <Select value={folder} onChange={(e) => setParam('folder', e.target.value === 'open' ? '' : e.target.value)} aria-label="Folder">{FOLDERS.map((f) => <option key={f.key} value={f.key}>{f.label} ({counts[f.key]})</option>)}</Select>
              <Select value={purpose} onChange={(e) => setParam('purpose', e.target.value)} aria-label="Purpose"><option value="">All purposes</option>{ENQUIRY_PURPOSES.map((p) => <option key={p}>{p}</option>)}</Select>
            </div>
            <div className="flex items-center justify-between text-[11.5px] text-mute">
              <span>{list.length} {list.length === 1 ? 'enquiry' : 'enquiries'}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className="bg-transparent font-semibold text-ink outline-none">
                <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="priority">High priority first</option>
              </select>
            </div>
          </div>
          {list.length === 0 ? (
            <EmptyState icon={Inbox} title={q || purpose ? 'No matching enquiries' : 'Nothing in this folder'} message={q || purpose ? 'Try a different search or purpose.' : 'New messages from the website appear here.'} />
          ) : (
            <ul className="scroll-thin flex-1 divide-y divide-line overflow-y-auto">
              {list.map((x) => (
                <li key={x.id}>
                  <Link to={`/enquiries/${x.id}${keepQuery}`} className={cx('block px-4 py-3 hover:bg-canvas', id === x.id && 'bg-soft/70 shadow-[inset_3px_0_0_var(--color-maroon)]')}>
                    <div className="flex items-center gap-2">
                      {x.status === 'new' && <span className="h-2 w-2 flex-none rounded-full bg-burg" aria-label="New" />}
                      <b className={cx('flex-1 truncate text-[12.8px]', x.status !== 'new' && 'font-semibold')}>{x.name}</b>
                      <span className="text-[11px] whitespace-nowrap text-mute">{relTime(x.createdAt)}</span>
                    </div>
                    <p className="truncate text-[12.5px]">{x.subject}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={x.status} />
                      {x.priority === 'high' && <Flag size={12} className="text-err" aria-label="High priority" />}
                      {isOverdue(x) && <Clock size={12} className="text-warn" aria-label="Overdue" />}
                      {x.attachmentName && <Paperclip size={12} className="text-mute" aria-label="Has attachment" />}
                      <span className="truncate text-[11px] text-mute">{x.purpose}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={cx('min-w-0', !id && 'hidden lg:block')}>
          {id ? <Detail id={id} admins={data.admins} onChanged={onChanged} onBack={() => navigate(`/enquiries${keepQuery}`)} /> : (
            <div className="hidden h-full place-items-center lg:grid"><EmptyState icon={Inbox} title="Select an enquiry" message="Choose a message from the list to read it, reply and track its progress." /></div>
          )}
        </section>
      </div>

      <Callout tone="info" className="mt-4">Replies are sent from your own phone, WhatsApp or email app. Only contact people about the request they sent.</Callout>

      <NewEnquiryModal open={params.get('new') === '1'} onClose={() => setParam('new', '')} onCreated={(rec) => {
        setData((d) => ({ ...d, items: [rec, ...d.items] }))
        refresh()
        navigate(`/enquiries/${rec.id}`)
      }} />
    </Page>
  )
}
