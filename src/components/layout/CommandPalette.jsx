import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, CornerDownLeft, FileText, Inbox, Search } from 'lucide-react'
import { NAV } from './nav'
import { useAuth } from '../../auth/AuthContext'
import { enquiriesRepo, eventsRepo, updatesRepo } from '../../services/repositories'
import { cx } from '../../utils/format'

/* Ctrl/⌘ + K: jump to pages, events, updates and enquiries. */
export function CommandPalette({ open, onClose }) {
  const [q, setQ] = useState('')
  const [records, setRecords] = useState([])
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const navigate = useNavigate()
  const { can } = useAuth()

  useEffect(() => {
    if (!open) return
    setQ('')
    setActive(0)
    setTimeout(() => inputRef.current?.focus(), 20)
    Promise.all([eventsRepo.list(), updatesRepo.list(), enquiriesRepo.list()])
      .then(([ev, up, en]) => setRecords([
        ...ev.map((e) => ({ id: e.id, label: e.title, hint: 'Event', icon: CalendarDays, to: `/events/${e.id}` })),
        ...up.map((u) => ({ id: u.id, label: u.title, hint: 'Update', icon: FileText, to: `/updates/${u.id}` })),
        ...en.map((x) => ({ id: x.id, label: `${x.subject} — ${x.name}`, hint: x.ref, icon: Inbox, to: `/enquiries/${x.id}` })),
      ]))
      .catch(() => setRecords([]))
  }, [open])

  const pages = useMemo(() => NAV.flatMap((g) => g.items).filter((i) => !i.perm || can(i.perm)).map((i) => ({ id: i.to, label: i.label, hint: 'Page', icon: i.icon, to: i.to })), [can])
  const results = useMemo(() => {
    const term = q.trim().toLowerCase()
    const all = [...pages, ...records]
    if (!term) return pages
    return all.filter((r) => r.label.toLowerCase().includes(term) || r.hint.toLowerCase().includes(term)).slice(0, 12)
  }, [q, pages, records])

  const go = (r) => { onClose(); navigate(r.to) }

  const onKey = (e) => {
    if (e.key === 'Escape') onClose()
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    if (e.key === 'Enter' && results[active]) go(results[active])
  }

  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-[85] flex items-start justify-center bg-[#1E1618]/40 p-4 pt-[12vh]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-modal" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={17} className="text-mute" />
          <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setActive(0) }} onKeyDown={onKey} placeholder="Search pages, events, updates, enquiries…" className="h-12 flex-1 bg-transparent text-[14px] outline-none" />
          <kbd className="rounded border border-line px-1.5 text-[10.5px] text-mute">Esc</kbd>
        </div>
        <ul className="scroll-thin max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-8 text-center text-[12.5px] text-mute">No results for “{q}”.</li>}
          {results.map((r, i) => (
            <li key={`${r.hint}-${r.id}`}>
              <button type="button" onMouseEnter={() => setActive(i)} onClick={() => go(r)} className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[12.8px]', i === active && 'bg-soft')}>
                <r.icon size={15} className="flex-none text-mute" />
                <span className="flex-1 truncate">{r.label}</span>
                <span className="text-[11px] text-faint">{r.hint}</span>
                {i === active && <CornerDownLeft size={13} className="text-mute" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  )
}
