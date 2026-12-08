import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { EyeOff, FileText, Pencil, Plus, Send, Star, Trash2 } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Card, PageHeader, Tabs } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Checkbox, Select } from '../../components/ui/Form'
import { EmptyState, ErrorState, PageLoading, StatusBadge } from '../../components/ui/Feedback'
import { Photo } from '../../components/ui/Media'
import { useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { BulkAction, BulkBar, SearchBox } from '../../components/ui/Toolbar'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { updatesRepo } from '../../services/repositories'
import { UPDATE_CATEGORIES } from '../../config/constants'
import { cx, fmtDateTime } from '../../utils/format'

const PAGE = 10

export default function Updates() {
  const toast = useToast()
  const confirm = useConfirm()
  const { can } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'all'
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [sel, setSel] = useState([])
  const [page, setPage] = useState(1)
  const { status, data, error, reload, setData } = useAsync(() => updatesRepo.list())

  const sorted = useMemo(() => [...(data || [])].sort((a, b) => (b.publishAt || b.updatedAt || '').localeCompare(a.publishAt || a.updatedAt || '')), [data])
  const counts = { all: sorted.length, published: 0, scheduled: 0, draft: 0 }
  sorted.forEach((u) => { counts[u.status] = (counts[u.status] || 0) + 1 })
  const filtered = sorted.filter((u) => (tab === 'all' || u.status === tab) && (!cat || u.category === cat) && `${u.title} ${u.summary}`.toLowerCase().includes(q.toLowerCase()))
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const list = filtered.slice((Math.min(page, pages) - 1) * PAGE, Math.min(page, pages) * PAGE)

  const setTab = (t) => { setSel([]); setPage(1); setParams(t === 'all' ? {} : { tab: t }) }

  const patch = async (ids, body, label) => {
    try {
      await updatesRepo.updateMany(ids, body)
      setData((d) => d.map((u) => (ids.includes(u.id) ? { ...u, ...body } : u)))
      toast.success(label)
      setSel([])
    } catch (e) {
      toast.error('Action failed', e.message)
    }
  }

  const removeMany = async (ids) => {
    if (!(await confirm({ title: ids.length > 1 ? `Delete ${ids.length} updates?` : 'Delete this update?', message: 'Deleted updates are removed from the website and cannot be recovered.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await updatesRepo.removeMany(ids)
      setData((d) => d.filter((u) => !ids.includes(u.id)))
      setSel([])
      toast.success(ids.length > 1 ? `${ids.length} updates deleted` : 'Update deleted')
    } catch (e) {
      toast.error('Could not delete', e.message)
    }
  }

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const allSelected = list.length > 0 && list.every((u) => sel.includes(u.id))

  return (
    <Page>
      <PageHeader title="Updates" description="News, announcements and statements for the Updates page."
        actions={can('editContent') && <Button variant="primary" icon={Plus} to="/updates/new">New update</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'all', label: 'All', count: counts.all },
        { value: 'published', label: 'Published', count: counts.published },
        { value: 'scheduled', label: 'Scheduled', count: counts.scheduled },
        { value: 'draft', label: 'Drafts', count: counts.draft },
      ]} />
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="Search updates" className="sm:w-72" />
        <Select value={cat} onChange={(e) => { setCat(e.target.value); setPage(1) }} className="sm:w-56" aria-label="Category">
          <option value="">All categories</option>
          {UPDATE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </div>
      <Card>
        {list.length === 0 ? (
          <EmptyState icon={FileText} title={q || cat ? 'No matching updates' : 'Nothing here yet'}
            action={q || cat ? <Button size="sm" onClick={() => { setQ(''); setCat('') }}>Clear filters</Button> : can('editContent') && <Button size="sm" variant="primary" icon={Plus} to="/updates/new">Write an update</Button>} />
        ) : (
          <ul className="divide-y divide-line">
            <li className="flex items-center gap-3 bg-canvas/60 px-4 py-2 text-[11px] font-semibold tracking-wide text-mute uppercase">
              <Checkbox label="Select all on this page" checked={allSelected} indeterminate={!allSelected && list.some((u) => sel.includes(u.id))} onChange={(v) => setSel(v ? list.map((u) => u.id) : [])} />
              <span>{filtered.length} updates</span>
            </li>
            {list.map((u) => (
              <li key={u.id} className={cx('flex items-center gap-3 px-4 py-3 hover:bg-canvas', sel.includes(u.id) && 'bg-soft/50')}>
                <Checkbox label={`Select ${u.title}`} checked={sel.includes(u.id)} onChange={(v) => setSel((s) => (v ? [...s, u.id] : s.filter((x) => x !== u.id)))} />
                <Photo src={u.imageUrl} tone={u.tone} className="hidden h-12 w-[72px] flex-none rounded-md sm:block" />
                <Link to={`/updates/${u.id}`} className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    {u.important && <Star size={13} className="flex-none fill-gold text-gold" aria-label="Important" />}
                    <b className="truncate text-[13px] hover:text-maroon">{u.title}</b>
                  </span>
                  <span className="block truncate text-[11.5px] text-mute">{u.category} · {u.status === 'scheduled' ? `Goes live ${fmtDateTime(u.publishAt)}` : u.status === 'published' ? fmtDateTime(u.publishAt) : `Edited ${fmtDateTime(u.updatedAt)}`}</span>
                </Link>
                <StatusBadge status={u.status} />
                <div className="hidden gap-0.5 sm:flex">
                  {can('editContent') && <IconButton icon={Pencil} label="Edit" onClick={() => navigate(`/updates/${u.id}`)} />}
                  {can('deleteContent') && <IconButton icon={Trash2} label="Delete" className="text-err" onClick={() => removeMany([u.id])} />}
                </div>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[12px] text-mute">
            <span>Page {Math.min(page, pages)} of {pages}</span>
            <div className="flex gap-1.5">
              <Button size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>
      <BulkBar count={sel.length} onClear={() => setSel([])}>
        {can('editContent') && <BulkAction icon={Send} onClick={() => patch(sel, { status: 'published', publishAt: new Date().toISOString() }, `${sel.length} updates published`)}>Publish now</BulkAction>}
        {can('editContent') && <BulkAction icon={EyeOff} onClick={() => patch(sel, { status: 'draft' }, `${sel.length} updates moved to drafts`)}>Unpublish</BulkAction>}
        {can('editContent') && <BulkAction icon={Star} onClick={() => patch(sel, { important: true }, 'Marked as important')}>Mark important</BulkAction>}
        {can('deleteContent') && <BulkAction icon={Trash2} danger onClick={() => removeMany(sel)}>Delete</BulkAction>}
      </BulkBar>
    </Page>
  )
}
