import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, CalendarOff, CalendarX2, Check, Clock, Mail, MessageCircle, Phone, Plus, Save, Settings2, Trash2, X } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Avatar, Card, CardHeader, PageHeader, Tabs } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, Input, Select, Textarea, Toggle } from '../../components/ui/Form'
import { Badge, Callout, EmptyState, ErrorState, LoadingRows, StatusBadge, statusLabel } from '../../components/ui/Feedback'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { Chips, SearchBox } from '../../components/ui/Toolbar'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { useBadges } from '../../context/BadgeContext'
import { appointmentsRepo } from '../../services/repositories'
import { isLocalMode } from '../../config/env'
import { cx, digitsOnly, fmtDate, fmtDateTime, fmtTime, todayIso } from '../../utils/format'

const ACTIVE = ['requested', 'confirmed']
const FILTERS = [
  { key: 'upcoming', label: 'Upcoming', test: (a, t) => ACTIVE.includes(a.status) && a.date >= t },
  { key: 'requested', label: 'Needs confirmation', test: (a, t) => a.status === 'requested' && a.date >= t },
  { key: 'conflict', label: 'Conflicts', test: (a, t) => !!a.conflict && a.date >= t },
  { key: 'today', label: 'Today', test: (a, t) => a.date === t },
  { key: 'past', label: 'Past', test: (a, t) => a.date < t },
  { key: 'closed', label: 'Declined / cancelled', test: (a) => ['rejected', 'cancelled'].includes(a.status) },
  { key: 'all', label: 'All', test: () => true },
]
const WEEKDAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [7, 'Sun']]

/* ---------------- Detail / actions ---------------- */
function AppointmentModal({ id, onClose, onChanged }) {
  const toast = useToast()
  const confirm = useConfirm()
  const { status, data: a, error, reload, setData } = useAsync(() => (id ? appointmentsRepo.get(id) : Promise.resolve(null)), [id])
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [resDate, setResDate] = useState('')
  const [resSlot, setResSlot] = useState('')
  const [slots, setSlots] = useState(null)

  useEffect(() => {
    if (a) { setNote(a.adminNote || ''); setMessage(a.statusMessage || ''); setResDate(''); setResSlot(''); setSlots(null) }
  }, [a?.id, a?.updatedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!resDate) return
    setSlots(null)
    setResSlot('')
    appointmentsRepo.slots(resDate).then(setSlots).catch((e) => setSlots({ status: 'error', reason: e.message, slots: [] }))
  }, [resDate])

  const change = async (patch, success) => {
    setBusy(true)
    try {
      const u = await appointmentsRepo.change(a.id, patch)
      setData(u)
      onChanged(u)
      toast.success(success)
      return true
    } catch (e) {
      toast.error('Could not update', e.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (st) => {
    if (['rejected', 'cancelled'].includes(st) && !(await confirm({ title: `${st === 'rejected' ? 'Decline' : 'Cancel'} this appointment?`, message: 'The visitor sees the new status when they check their reference.', confirmLabel: st === 'rejected' ? 'Decline' : 'Cancel appointment', danger: true }))) return
    change({ status: st }, `Marked as ${statusLabel(st).toLowerCase()}`)
  }

  const reschedule = async () => {
    if (await change({ date: resDate, slot: resSlot }, `Rescheduled to ${fmtDate(resDate)} at ${fmtTime(resSlot)}`)) { setResDate(''); setResSlot('') }
  }

  const footer = <Button variant="ghost" onClick={onClose}>Close</Button>
  if (!id) return null
  return (
    <Modal open={!!id} onClose={onClose} size="lg" title={a ? `${a.name} · ${a.ref}` : 'Appointment'} description={a ? `${a.purpose} · requested ${fmtDateTime(a.createdAt)}` : undefined} footer={footer}>
      {status === 'loading' && !a && <LoadingRows rows={5} />}
      {!a && status === 'error' && <ErrorState title="Appointment not found" message={error?.message} onRetry={reload} />}
      {a && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={a.status} />
            <Badge tone="gold" dot={false}><CalendarClock size={12} />{fmtDate(a.date)} · {fmtTime(a.slot)}</Badge>
          </div>
          {a.conflict && (
            <Callout tone="warn" icon={AlertTriangle}>
              <b>Schedule conflict.</b> {a.conflict}. Reschedule this appointment or decline it, then let the visitor know.
            </Callout>
          )}

          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line p-3">
            <Avatar name={a.name} />
            <div className="min-w-0 flex-1 text-[12.5px]">
              <b className="block text-[13px]">{a.name}</b>
              <span className="text-mute">{[a.district, a.mobile, a.email].filter(Boolean).join(' · ')}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" icon={Phone} href={`tel:+91${a.mobile}`}>Call</Button>
              <Button size="sm" icon={MessageCircle} href={`https://wa.me/${digitsOnly(a.mobile)}?text=${encodeURIComponent(`Namaskaram ${a.name}, this is regarding your appointment ${a.ref} on ${fmtDate(a.date)} at ${fmtTime(a.slot)}.`)}`}>WhatsApp</Button>
              {a.email && <Button size="sm" icon={Mail} href={`mailto:${a.email}?subject=${encodeURIComponent(`Your appointment ${a.ref}`)}`}>Email</Button>}
            </div>
          </div>
          {a.notes && <p className="rounded-lg bg-canvas p-3 text-[13px] whitespace-pre-line"><b className="mb-1 block text-[11px] tracking-wide text-mute uppercase">Visitor’s note</b>{a.notes}</p>}

          <div>
            <b className="mb-2 block text-[11.5px] tracking-wide text-mute uppercase">Status</b>
            <div className="flex flex-wrap gap-2">
              {a.status !== 'confirmed' && ACTIVE.includes(a.status) && <Button size="sm" variant="primary" icon={Check} loading={busy} disabled={!!a.conflict} onClick={() => setStatus('confirmed')}>Confirm</Button>}
              {a.status === 'requested' && <Button size="sm" icon={X} disabled={busy} onClick={() => setStatus('rejected')}>Decline</Button>}
              {a.status === 'confirmed' && <Button size="sm" icon={Check} disabled={busy} onClick={() => setStatus('completed')}>Mark completed</Button>}
              {a.status === 'confirmed' && <Button size="sm" icon={Clock} disabled={busy} onClick={() => setStatus('no_show')}>No-show</Button>}
              {ACTIVE.includes(a.status) && <Button size="sm" variant="danger" icon={CalendarX2} disabled={busy} onClick={() => setStatus('cancelled')}>Cancel</Button>}
              {!ACTIVE.includes(a.status) && <Button size="sm" disabled={busy} onClick={() => change({ status: 'requested' }, 'Re-opened')}>Re-open</Button>}
            </div>
          </div>

          {ACTIVE.includes(a.status) && (
            <div className="rounded-lg border border-line p-3">
              <b className="mb-2 block text-[11.5px] tracking-wide text-mute uppercase">Reschedule</b>
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <Field label="New date" htmlFor="rs-date"><Input id="rs-date" type="date" min={todayIso()} value={resDate} onChange={(e) => setResDate(e.target.value)} /></Field>
                <Field label="Time slot" htmlFor="rs-slot">
                  <Select id="rs-slot" value={resSlot} disabled={!slots || slots.status !== 'available'} onChange={(e) => setResSlot(e.target.value)}>
                    <option value="">{!resDate ? 'Pick a date first' : !slots ? 'Loading…' : slots.status !== 'available' ? 'Not available' : 'Choose…'}</option>
                    {(slots?.slots || []).filter((s) => s.available).map((s) => <option key={s.time} value={s.time}>{fmtTime(s.time)} · {s.remaining} left</option>)}
                  </Select>
                </Field>
                <Button variant="primary" disabled={!resDate || !resSlot || busy} onClick={reschedule}>Move</Button>
              </div>
              {slots && slots.status !== 'available' && <p className="mt-2 text-[12px] text-warn">{slots.reason || statusLabel(slots.status)}</p>}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Message shown to the visitor" hint="max 400" htmlFor="ap-msg"><Textarea id="ap-msg" rows={3} maxLength={400} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
            <Field label="Internal note" hint="staff only" htmlFor="ap-note"><Textarea id="ap-note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
          <div className="flex justify-end">
            <Button icon={Save} loading={busy} disabled={note === (a.adminNote || '') && message === (a.statusMessage || '')} onClick={() => change({ adminNote: note, statusMessage: message }, 'Saved')}>Save notes</Button>
          </div>

          <div>
            <b className="mb-2 block text-[11.5px] tracking-wide text-mute uppercase">Activity</b>
            <ol className="flex flex-col gap-1.5 text-[12px]">
              {[...(a.activity || [])].reverse().map((x, i) => (
                <li key={i} className="flex gap-2"><span className="w-36 flex-none text-mute">{fmtDateTime(x.at)}</span><span>{x.text}</span></li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Modal>
  )
}

/* ---------------- Requests list ---------------- */
function Requests() {
  const { status, data, error, reload, setData } = useAsync(() => appointmentsRepo.list(), [])
  const { refresh } = useBadges()
  const [filter, setFilter] = useState('upcoming')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const today = todayIso()
  const list = useMemo(() => data || [], [data])
  const f = FILTERS.find((x) => x.key === filter)
  const shown = list
    .filter((a) => f.test(a, today))
    .filter((a) => !q || `${a.name} ${a.ref} ${a.mobile} ${a.purpose} ${a.district}`.toLowerCase().includes(q.toLowerCase()))
  if (filter === 'past' || filter === 'all' || filter === 'closed') shown.reverse()

  const onChanged = (u) => { setData((l) => (l || []).map((x) => (x.id === u.id ? u : x))); refresh() }

  if (status === 'loading') return <LoadingRows rows={6} />
  if (status === 'error' && !data) return <ErrorState message={error?.message} onRetry={reload} />

  // Group by date for a diary-style view.
  const groups = []
  shown.forEach((a) => {
    const g = groups[groups.length - 1]
    if (g?.date === a.date) g.items.push(a)
    else groups.push({ date: a.date, items: [a] })
  })

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Chips value={filter} onChange={setFilter} options={FILTERS.map((x) => ({ value: x.key, label: x.label, count: list.filter((a) => x.test(a, today)).length }))} />
        <SearchBox value={q} onChange={setQ} placeholder="Name, reference, mobile…" className="lg:w-72" />
      </div>
      {!shown.length ? (
        <Card><EmptyState icon={CalendarClock} title="No appointments here" message={filter === 'upcoming' ? 'Requests booked on the public website appear here.' : 'Try another filter.'} /></Card>
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((g) => (
            <Card key={g.date}>
              <CardHeader title={`${fmtDate(g.date)}${g.date === today ? ' · Today' : ''}`}>
                <span className="text-[12px] text-mute">{g.items.length} appointment{g.items.length > 1 ? 's' : ''}</span>
              </CardHeader>
              <ul className="divide-y divide-line">
                {g.items.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => setOpen(a.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-canvas sm:px-[18px]">
                      <span className="w-[70px] flex-none font-mono text-[12.5px] font-semibold">{fmtTime(a.slot)}</span>
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[13px]">{a.name}</b>
                        <span className="block truncate text-[12px] text-mute">{a.purpose} · {a.ref}{a.district && ` · ${a.district}`}</span>
                      </span>
                      {a.conflict && <Badge tone="warn" className="hidden sm:inline-flex"><AlertTriangle size={11} />Conflict</Badge>}
                      <StatusBadge status={a.status} />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
      <AppointmentModal id={open} onClose={() => setOpen(null)} onChanged={onChanged} />
    </>
  )
}

/* ---------------- Blocked dates ---------------- */
function BlockedDates() {
  const toast = useToast()
  const confirm = useConfirm()
  const { status, data, error, reload, setData } = useAsync(() => appointmentsRepo.blockedDates(), [])
  const [date, setDate] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [errs, setErrs] = useState({})

  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrs({})
    try {
      const d = await appointmentsRepo.block(date, reason)
      setData((l) => [...(l || []), d].sort((x, y) => x.date.localeCompare(y.date)))
      setDate('')
      setReason('')
      toast.success('Date blocked', 'Visitors can no longer book it.')
    } catch (err) {
      setErrs(err.fieldErrors || {})
      toast.error('Could not block the date', err.message)
    } finally {
      setBusy(false)
    }
  }
  const remove = async (d) => {
    if (!(await confirm({ title: `Unblock ${fmtDate(d.date)}?`, message: 'Visitors will be able to book this day again (unless she has a programme).', confirmLabel: 'Unblock' }))) return
    try {
      await appointmentsRepo.unblock(d.id)
      setData((l) => l.filter((x) => x.id !== d.id))
      toast.success('Date unblocked')
    } catch (err) {
      toast.error('Could not unblock', err.message)
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit p-5">
        <h2 className="text-[13px] font-semibold">Block a date</h2>
        <p className="mt-0.5 mb-4 text-[12px] text-mute">Holidays, travel or office closures. Days with a published event are blocked automatically.</p>
        <form onSubmit={add} className="flex flex-col gap-3">
          <Field label="Date" htmlFor="bd-date" error={errs.date}><Input id="bd-date" type="date" min={todayIso()} required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Reason" hint="shown to visitors" htmlFor="bd-reason" error={errs.reason}><Input id="bd-reason" required maxLength={140} placeholder="e.g. Office closed for Sankranti" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <Button type="submit" variant="primary" icon={Plus} loading={busy} disabled={!date || !reason.trim()}>Block date</Button>
        </form>
      </Card>
      <Card>
        <CardHeader title="Blocked dates" />
        {status === 'loading' ? <div className="p-4"><LoadingRows rows={3} /></div>
          : status === 'error' && !data ? <ErrorState message={error?.message} onRetry={reload} />
          : !data?.length ? <EmptyState icon={CalendarOff} title="No blocked dates" message="Every working day is open for booking." />
          : (
            <ul className="divide-y divide-line">
              {data.map((d) => (
                <li key={d.id} className={cx('flex items-center gap-3 px-4 py-3 sm:px-[18px]', d.date < todayIso() && 'opacity-60')}>
                  <span className="w-28 flex-none text-[12.8px] font-semibold">{fmtDate(d.date)}</span>
                  <span className="min-w-0 flex-1 truncate text-[12.8px] text-mute">{d.reason}</span>
                  <IconButton icon={Trash2} label={`Unblock ${d.date}`} onClick={() => remove(d)} />
                </li>
              ))}
            </ul>
          )}
      </Card>
    </div>
  )
}

/* ---------------- Booking rules ---------------- */
function Rules() {
  const toast = useToast()
  const { can } = useAuth()
  const editable = can('manageSettings')
  const { status, data, error, reload, setData } = useAsync(() => appointmentsRepo.settings(), [])
  const [s, setS] = useState(null)
  const [slotsText, setSlotsText] = useState('')
  const [purposesText, setPurposesText] = useState('')
  const [busy, setBusy] = useState(false)
  const [errs, setErrs] = useState({})

  useEffect(() => {
    if (data) { setS(data); setSlotsText(data.slots.join(', ')); setPurposesText(data.purposes.join('\n')) }
  }, [data])

  if (status === 'loading' || (!s && !error)) return <LoadingRows rows={6} />
  if (!s) return <ErrorState message={error?.message} onRetry={reload} />

  const set = (k) => (v) => setS((x) => ({ ...x, [k]: v }))
  const num = (k) => (e) => set(k)(Number(e.target.value))
  const save = async () => {
    setBusy(true)
    setErrs({})
    try {
      const body = { ...s, slots: slotsText.split(/[,\s]+/).filter(Boolean), purposes: purposesText.split('\n').map((x) => x.trim()).filter(Boolean) }
      const saved = await appointmentsRepo.saveSettings(body)
      setData(saved)
      toast.success('Booking rules saved')
    } catch (e) {
      setErrs(e.fieldErrors || {})
      toast.error('Could not save', e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {!editable && <Callout tone="info">Only a Super Admin can change booking rules.</Callout>}
      <Card className="p-5">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[13px] font-semibold">Online booking</h2>
            <p className="text-[12px] text-mute">When paused, visitors can still check or cancel existing appointments.</p>
          </div>
          <Toggle checked={s.enabled} disabled={!editable} onChange={set('enabled')} label="Online booking enabled" />
        </div>
        <fieldset disabled={!editable} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Working days" error={errs.workingDays} className="sm:col-span-2 lg:col-span-4">
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map(([n, l]) => {
                const on = s.workingDays.includes(n)
                return <button key={n} type="button" aria-pressed={on} onClick={() => set('workingDays')(on ? s.workingDays.filter((d) => d !== n) : [...s.workingDays, n].sort())} className={cx('rounded-lg border px-3 py-1.5 text-[12px] font-medium', on ? 'border-maroon bg-maroon text-white' : 'border-line-2 bg-white')}>{l}</button>
              })}
            </div>
          </Field>
          <Field label="Time slots" hint="HH:mm, comma separated" error={errs.slots} className="sm:col-span-2 lg:col-span-4" htmlFor="r-slots"><Input id="r-slots" value={slotsText} onChange={(e) => setSlotsText(e.target.value)} /></Field>
          <Field label="Minutes per slot" error={errs.slotMinutes} htmlFor="r-min"><Input id="r-min" type="number" min={5} max={240} value={s.slotMinutes} onChange={num('slotMinutes')} /></Field>
          <Field label="People per slot" error={errs.capacityPerSlot} htmlFor="r-cap"><Input id="r-cap" type="number" min={1} max={50} value={s.capacityPerSlot} onChange={num('capacityPerSlot')} /></Field>
          <Field label="Book up to (days ahead)" error={errs.bookingWindowDays} htmlFor="r-win"><Input id="r-win" type="number" min={1} max={365} value={s.bookingWindowDays} onChange={num('bookingWindowDays')} /></Field>
          <Field label="Minimum notice (hours)" error={errs.minNoticeHours} htmlFor="r-notice"><Input id="r-notice" type="number" min={0} max={240} value={s.minNoticeHours} onChange={num('minNoticeHours')} /></Field>
          <Field label="Location" className="sm:col-span-2" htmlFor="r-loc"><Input id="r-loc" maxLength={160} value={s.location} onChange={(e) => set('location')(e.target.value)} /></Field>
          <Field label="Purposes" hint="one per line" error={errs.purposes} className="sm:col-span-2 sm:row-span-2" htmlFor="r-purp"><Textarea id="r-purp" rows={6} value={purposesText} onChange={(e) => setPurposesText(e.target.value)} /></Field>
          <Field label="Instructions for visitors" className="sm:col-span-2" htmlFor="r-ins"><Textarea id="r-ins" rows={3} maxLength={500} value={s.instructions} onChange={(e) => set('instructions')(e.target.value)} /></Field>
        </fieldset>
        <Callout tone="info" className="mt-5">Days on which a <b>published event</b> is scheduled are always closed for appointments, so meetings never clash with her programmes.</Callout>
      </Card>
      {editable && <div className="flex justify-end"><Button variant="primary" icon={Save} loading={busy} onClick={save}>Save rules</Button></div>}
    </div>
  )
}

export default function Appointments() {
  const [tab, setTab] = useState('requests')
  const { counts } = useBadges()
  if (isLocalMode()) {
    return (
      <Page>
        <PageHeader title="Appointments" description="Meeting requests booked from the public website." />
        <Card><EmptyState icon={CalendarClock} title="Appointments need the backend" message="Online booking checks her event schedule and slot capacity on the server. Set VITE_DATA_MODE=api and VITE_API_BASE_URL to use this page." /></Card>
      </Page>
    )
  }
  return (
    <Page>
      <PageHeader title="Appointments" description="Requests to meet her, booked from the public website. Days with a published event are closed automatically." />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'requests', label: 'Requests', icon: CalendarClock, count: counts.appointmentsRequested || undefined },
        { value: 'blocked', label: 'Blocked dates', icon: CalendarOff },
        { value: 'rules', label: 'Booking rules', icon: Settings2 },
      ]} />
      {tab === 'requests' && <Requests />}
      {tab === 'blocked' && <BlockedDates />}
      {tab === 'rules' && <Rules />}
    </Page>
  )
}
