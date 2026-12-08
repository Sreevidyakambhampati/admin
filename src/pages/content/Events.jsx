import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, Copy, Eye, EyeOff, MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Card, PageHeader, Tabs } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Checkbox, Select, Toggle } from '../../components/ui/Form'
import { EmptyState, ErrorState, PageLoading, StatusBadge } from '../../components/ui/Feedback'
import { Photo } from '../../components/ui/Media'
import { useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { BulkAction, BulkBar, SearchBox } from '../../components/ui/Toolbar'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { eventsRepo } from '../../services/repositories'
import { EVENT_CATEGORIES } from '../../config/constants'
import { cx, dayNum, fmtTime, monthShort, todayIso } from '../../utils/format'

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function CalendarView({ events }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const navigate = useNavigate()
  const y = cursor.getFullYear()
  const m = cursor.getMonth()
  const offset = (new Date(y, m, 1).getDay() + 6) % 7
  const days = new Date(y, m + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => i - offset + 1)
  const iso = (d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const today = todayIso()

  return (
    <Card>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <b className="text-[14px]">{cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</b>
        <div className="flex gap-1">
          <IconButton icon={ChevronLeft} label="Previous month" onClick={() => setCursor(new Date(y, m - 1, 1))} />
          <Button size="sm" onClick={() => { const d = new Date(); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)) }}>Today</Button>
          <IconButton icon={ChevronRight} label="Next month" onClick={() => setCursor(new Date(y, m + 1, 1))} />
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[640px] grid-cols-7">
          {WEEK.map((d) => <div key={d} className="border-b border-line px-2 py-2 text-[11px] font-semibold text-mute">{d}</div>)}
          {cells.map((d, i) => {
            const valid = d > 0 && d <= days
            const dayEvents = valid ? events.filter((e) => e.date === iso(d)) : []
            return (
              <div key={i} className={cx('min-h-[96px] border-r border-b border-line p-1.5 [&:nth-child(7n)]:border-r-0', !valid && 'bg-canvas/60')}>
                {valid && (
                  <>
                    <span className={cx('mb-1 grid h-6 w-6 place-items-center rounded-full text-[11.5px]', iso(d) === today ? 'bg-maroon font-bold text-white' : 'text-mute')}>{d}</span>
                    {dayEvents.map((e) => (
                      <button key={e.id} type="button" onClick={() => navigate(`/events/${e.id}`)} className={cx('mb-1 block w-full truncate rounded px-1.5 py-1 text-left text-[11px] font-semibold', e.status === 'published' ? 'bg-soft text-maroon' : 'bg-[#F0EEEE] text-mute')}>
                        {fmtTime(e.startTime)} {e.title}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}

export default function Events() {
  const toast = useToast()
  const confirm = useConfirm()
  const { can } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'upcoming'
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [sel, setSel] = useState([])
  const { status, data, error, reload, setData } = useAsync(() => eventsRepo.list())

  const today = todayIso()
  const buckets = useMemo(() => {
    const all = data || []
    return {
      upcoming: all.filter((e) => e.status === 'published' && e.date >= today).sort((a, b) => a.date.localeCompare(b.date)),
      past: all.filter((e) => e.status === 'published' && e.date < today).sort((a, b) => b.date.localeCompare(a.date)),
      drafts: all.filter((e) => e.status !== 'published').sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    }
  }, [data, today])

  const list = (buckets[tab] || []).filter((e) => (!cat || e.category === cat) && `${e.title} ${e.venue} ${e.city}`.toLowerCase().includes(q.toLowerCase()))

  const setTab = (t) => { setSel([]); setParams(t === 'upcoming' ? {} : { tab: t }) }

  const patchLocal = (ids, patch) => setData((d) => d.map((e) => (ids.includes(e.id) ? { ...e, ...patch } : e)))

  const toggleVisible = async (e) => {
    const next = e.status === 'published' ? 'draft' : 'published'
    patchLocal([e.id], { status: next })
    try {
      await eventsRepo.update(e.id, { status: next })
      toast.success(next === 'published' ? 'Event is now visible on the website' : 'Event hidden from the website')
    } catch (err) {
      patchLocal([e.id], { status: e.status })
      toast.error('Could not change visibility', err.message)
    }
  }

  const bulk = async (patch, label) => {
    try {
      await eventsRepo.updateMany(sel, patch)
      patchLocal(sel, patch)
      toast.success(`${sel.length} events ${label}`)
      setSel([])
    } catch (e) {
      toast.error('Bulk action failed', e.message)
    }
  }

  const removeMany = async (ids) => {
    if (!(await confirm({ title: ids.length > 1 ? `Delete ${ids.length} events?` : 'Delete this event?', message: 'Deleted events are removed from the website and cannot be recovered.', confirmLabel: 'Delete', danger: true }))) return
    try {
      await eventsRepo.removeMany(ids)
      setData((d) => d.filter((e) => !ids.includes(e.id)))
      setSel((s) => s.filter((id) => !ids.includes(id)))
      toast.success(ids.length > 1 ? `${ids.length} events deleted` : 'Event deleted')
    } catch (e) {
      toast.error('Could not delete', e.message)
    }
  }

  const duplicate = async (e) => {
    try {
      const { id: _id, slug: _s, createdAt: _c, updatedAt: _u, ...rest } = e
      const copy = await eventsRepo.create({ ...rest, title: `${e.title} (copy)`, status: 'draft' })
      setData((d) => [copy, ...d])
      toast.success('Duplicated as draft', null, { label: 'Open draft', onClick: () => navigate(`/events/${copy.id}`) })
    } catch (err) {
      toast.error('Could not duplicate', err.message)
    }
  }

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const allSelected = list.length > 0 && list.every((e) => sel.includes(e.id))

  return (
    <Page>
      <PageHeader title="Events" description="Upcoming and past events shown on the public website."
        actions={can('editContent') && <Button variant="primary" icon={Plus} to="/events/new">New event</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'upcoming', label: 'Upcoming', count: buckets.upcoming.length },
        { value: 'past', label: 'Past', count: buckets.past.length },
        { value: 'drafts', label: 'Drafts & hidden', count: buckets.drafts.length },
        { value: 'calendar', label: 'Calendar', icon: CalendarDays },
      ]} />

      {tab === 'calendar' ? <CalendarView events={data} /> : (
        <>
          <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
            <SearchBox value={q} onChange={setQ} placeholder="Search title, venue, city" className="sm:w-72" />
            <Select value={cat} onChange={(e) => setCat(e.target.value)} className="sm:w-52" aria-label="Category">
              <option value="">All categories</option>
              {EVENT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </div>
          <Card>
            {list.length === 0 ? (
              <EmptyState icon={CalendarDays} title={q || cat ? 'No matching events' : tab === 'drafts' ? 'No drafts' : `No ${tab} events`}
                action={q || cat ? <Button size="sm" onClick={() => { setQ(''); setCat('') }}>Clear filters</Button> : can('editContent') && <Button size="sm" variant="primary" icon={Plus} to="/events/new">New event</Button>} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[12.5px]">
                  <thead className="text-[11px] tracking-wide text-mute uppercase">
                    <tr className="border-b border-line">
                      <th className="w-10 px-4 py-2.5"><Checkbox label="Select all" checked={allSelected} indeterminate={!allSelected && list.some((e) => sel.includes(e.id))} onChange={(v) => setSel(v ? list.map((e) => e.id) : [])} /></th>
                      <th className="px-2 py-2.5 font-semibold">Event</th>
                      <th className="px-2 py-2.5 font-semibold">Date & time</th>
                      <th className="px-2 py-2.5 font-semibold">Location</th>
                      <th className="px-2 py-2.5 font-semibold">Status</th>
                      <th className="px-2 py-2.5 font-semibold">Visible</th>
                      <th className="px-4 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((e) => (
                      <tr key={e.id} className={cx('border-b border-line last:border-0 hover:bg-canvas', sel.includes(e.id) && 'bg-soft/50')}>
                        <td className="px-4 py-2.5"><Checkbox label={`Select ${e.title}`} checked={sel.includes(e.id)} onChange={(v) => setSel((s) => (v ? [...s, e.id] : s.filter((x) => x !== e.id)))} /></td>
                        <td className="px-2 py-2.5">
                          <Link to={`/events/${e.id}`} className="flex items-center gap-3">
                            <Photo src={e.posterUrl} tone={e.tone} className="h-10 w-14 flex-none rounded-md" />
                            <span className="min-w-0"><b className="block max-w-[260px] truncate hover:text-maroon">{e.title}</b><span className="text-[11px] text-mute">{e.category}</span></span>
                          </Link>
                        </td>
                        <td className="px-2 py-2.5 whitespace-nowrap"><b>{dayNum(e.date)} {monthShort(e.date)}</b> {e.date?.slice(0, 4)}<span className="block text-[11px] text-mute">{fmtTime(e.startTime)}{e.endTime && ` – ${fmtTime(e.endTime)}`}</span></td>
                        <td className="px-2 py-2.5"><span className="flex items-center gap-1"><MapPin size={12} className="text-mute" />{e.venue}</span><span className="text-[11px] text-mute">{e.city}</span></td>
                        <td className="px-2 py-2.5"><StatusBadge status={e.status} /></td>
                        <td className="px-2 py-2.5"><Toggle checked={e.status === 'published'} onChange={() => toggleVisible(e)} label="Visible on website" disabled={!can('editContent')} /></td>
                        <td className="px-4 py-2.5">
                          <div className="flex justify-end gap-0.5">
                            {can('editContent') && <IconButton icon={Pencil} label="Edit" onClick={() => navigate(`/events/${e.id}`)} />}
                            {can('editContent') && <IconButton icon={Copy} label="Duplicate" onClick={() => duplicate(e)} />}
                            {can('deleteContent') && <IconButton icon={Trash2} label="Delete" className="text-err" onClick={() => removeMany([e.id])} />}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <BulkBar count={sel.length} onClear={() => setSel([])}>
            {can('editContent') && <BulkAction icon={Eye} onClick={() => bulk({ status: 'published' }, 'published')}>Publish</BulkAction>}
            {can('editContent') && <BulkAction icon={EyeOff} onClick={() => bulk({ status: 'draft' }, 'hidden')}>Hide</BulkAction>}
            {can('deleteContent') && <BulkAction icon={Trash2} danger onClick={() => removeMany(sel)}>Delete</BulkAction>}
          </BulkBar>
        </>
      )}
    </Page>
  )
}
