import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Bell, CalendarDays, CheckCheck, ChevronDown, FileText, Image, Inbox, LogOut, Megaphone, Menu, Plus, Search, Settings, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { useBadges } from '../../context/BadgeContext'
import { ROLES } from '../../auth/authService'
import { Avatar } from '../ui/Card'
import { relTime, cx } from '../../utils/format'

function useOutside(open, close) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) close() }
    const k = (e) => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k) }
  }, [open, close])
  return ref
}

function Dropdown({ open, children, className = '' }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.14 }} className={cx('absolute right-0 top-[calc(100%+6px)] z-50 rounded-xl border border-line bg-white p-1.5 shadow-pop', className)}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const QUICK = [
  { to: '/social/publish', label: 'New social post', icon: Megaphone, perm: 'publishSocial' },
  { to: '/events/new', label: 'New event', icon: CalendarDays, perm: 'editContent' },
  { to: '/updates/new', label: 'New update', icon: FileText, perm: 'editContent' },
  { to: '/gallery?upload=1', label: 'Upload photos', icon: Image, perm: 'editContent' },
  { to: '/enquiries?new=1', label: 'Log an enquiry', icon: Inbox },
]

const NOTE_ICONS = { enquiry: [Inbox, 'bg-info-bg text-info'], approval: [ShieldCheck, 'bg-gold-l text-gold-ink'], failed: [AlertTriangle, 'bg-err-bg text-err'], overdue: [AlertTriangle, 'bg-warn-bg text-warn'] }

export function Topbar({ onMenu, onSearch }) {
  const { user, isDemo, signOut, can } = useAuth()
  const { notifications } = useBadges()
  const navigate = useNavigate()
  const [menu, setMenu] = useState(null)
  const close = () => setMenu(null)
  const createRef = useOutside(menu === 'create', close)
  const bellRef = useOutside(menu === 'bell', close)
  const userRef = useOutside(menu === 'user', close)
  const [seen, setSeen] = useState(() => sessionStorage.getItem('vak_seen_notes') || '')
  const unseen = notifications.filter((n) => !seen.split(',').includes(n.id)).length

  const markAll = () => {
    const ids = notifications.map((n) => n.id).join(',')
    sessionStorage.setItem('vak_seen_notes', ids)
    setSeen(ids)
  }

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <header className="sticky top-0 z-40 flex h-[58px] items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur md:px-6">
      <button type="button" onClick={onMenu} aria-label="Open menu" className="rounded-lg p-1.5 hover:bg-canvas lg:hidden"><Menu size={20} /></button>

      <button type="button" onClick={onSearch} className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-line bg-canvas px-3 text-left text-[12.5px] text-faint transition hover:border-line-2 sm:max-w-sm">
        <Search size={15} /><span className="flex-1 truncate">Search…</span>
        <kbd className="hidden rounded border border-line bg-white px-1.5 text-[10.5px] text-mute sm:block">Ctrl K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
        {isDemo && <span title="Local demo mode: data is stored in this browser only" className="hidden rounded-full bg-gold-l px-2.5 py-1 text-[11px] font-semibold text-gold-ink sm:inline">Demo mode</span>}
        <span className="hidden text-[12px] text-mute xl:inline">{today}</span>

        <div ref={createRef} className="relative">
          <button type="button" onClick={() => setMenu(menu === 'create' ? null : 'create')} aria-expanded={menu === 'create'} className="flex h-[34px] items-center gap-1.5 rounded-lg bg-maroon px-2.5 text-[12.5px] font-semibold text-white hover:bg-maroon-800 sm:px-3">
            <Plus size={16} /><span className="hidden sm:inline">Create</span><ChevronDown size={14} className="hidden sm:block" />
          </button>
          <Dropdown open={menu === 'create'} className="w-56">
            {QUICK.filter((q) => !q.perm || can(q.perm)).map((q) => (
              <button key={q.to} type="button" onClick={() => { close(); navigate(q.to) }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.8px] hover:bg-canvas">
                <q.icon size={15} className="text-mute" />{q.label}
              </button>
            ))}
          </Dropdown>
        </div>

        <div ref={bellRef} className="relative">
          <button type="button" onClick={() => setMenu(menu === 'bell' ? null : 'bell')} aria-label={`Notifications${unseen ? `, ${unseen} new` : ''}`} className="relative rounded-lg p-2 text-[#5E595F] hover:bg-canvas">
            <Bell size={18} />
            {unseen > 0 && <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-burg px-1 text-[9.5px] font-bold text-white">{unseen}</span>}
          </button>
          <Dropdown open={menu === 'bell'} className="w-[330px] max-w-[calc(100vw-2rem)] p-0">
            <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
              <b className="text-[13px]">Notifications</b>
              {notifications.length > 0 && <button type="button" onClick={markAll} className="flex items-center gap-1 text-[11.5px] font-semibold text-maroon"><CheckCheck size={13} />Mark all read</button>}
            </div>
            <ul className="scroll-thin max-h-80 overflow-y-auto p-1.5">
              {notifications.length === 0 && <li className="px-3 py-8 text-center text-[12px] text-mute">You’re all caught up.</li>}
              {notifications.map((n) => {
                const [Icon, cls] = NOTE_ICONS[n.kind]
                const isNew = !seen.split(',').includes(n.id)
                return (
                  <li key={n.id}>
                    <Link to={n.to} onClick={close} className="flex gap-2.5 rounded-lg px-2.5 py-2 hover:bg-canvas">
                      <span className={cx('grid h-7 w-7 flex-none place-items-center rounded-lg', cls)}><Icon size={14} /></span>
                      <span className="min-w-0 flex-1">
                        <span className={cx('block text-[12.5px] leading-snug', isNew && 'font-semibold')}>{n.title}</span>
                        {n.at && <span className="text-[11px] text-mute">{relTime(n.at)}</span>}
                      </span>
                      {isNew && <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-burg" />}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Dropdown>
        </div>

        <div ref={userRef} className="relative">
          <button type="button" onClick={() => setMenu(menu === 'user' ? null : 'user')} aria-label="Account menu" className="flex items-center gap-1 rounded-full p-0.5 hover:bg-canvas">
            <Avatar name={user?.name} />
            <ChevronDown size={14} className="hidden text-mute sm:block" />
          </button>
          <Dropdown open={menu === 'user'} className="w-60">
            <div className="border-b border-line px-2.5 pt-1.5 pb-2.5">
              <b className="block text-[13px]">{user?.name}</b>
              <span className="block truncate text-[11.5px] text-mute">{user?.email}</span>
              <span className="mt-1.5 inline-block rounded-full bg-soft px-2 py-0.5 text-[10.5px] font-semibold text-maroon">{ROLES[user?.role]}</span>
            </div>
            <div className="py-1">
              <button type="button" onClick={() => { close(); navigate('/profile') }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.8px] hover:bg-canvas"><User size={15} className="text-mute" />Public profile</button>
              {can('manageSettings') && <button type="button" onClick={() => { close(); navigate('/settings') }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.8px] hover:bg-canvas"><Settings size={15} className="text-mute" />Settings</button>}
              <button type="button" onClick={() => { close(); signOut() }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.8px] text-err hover:bg-err-bg"><LogOut size={15} />Sign out</button>
            </div>
          </Dropdown>
        </div>
      </div>
    </header>
  )
}
