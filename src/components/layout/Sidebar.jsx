import { NavLink } from 'react-router-dom'
import { ExternalLink, LogOut } from 'lucide-react'
import { NAV } from './nav'
import { useAuth } from '../../auth/AuthContext'
import { useBadges } from '../../context/BadgeContext'
import { ROLES } from '../../auth/authService'
import { Avatar } from '../ui/Card'
import { publicUrl } from '../../config/env'
import { cx } from '../../utils/format'

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-maroon font-serif text-[15px] font-bold text-gold">AK</span>
      <div className="leading-tight">
        <b className="block text-[13px]">Asha Kiran</b>
        <span className="text-[11px] text-mute">Admin Console</span>
      </div>
    </div>
  )
}

export function SidebarNav({ onNavigate }) {
  const { can } = useAuth()
  const { counts } = useBadges()
  return (
    <nav aria-label="Main" className="flex flex-col gap-4">
      {NAV.map((g, i) => {
        const items = g.items.filter((it) => !it.perm || can(it.perm))
        if (!items.length) return null
        return (
          <div key={i}>
            {g.group && <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold tracking-[0.12em] text-faint uppercase">{g.group}</p>}
            <ul className="flex flex-col gap-0.5">
              {items.map((it) => {
                const n = it.badge ? counts[it.badge] : 0
                return (
                  <li key={it.to}>
                    <NavLink
                      to={it.to}
                      end={it.end}
                      onClick={onNavigate}
                      className={({ isActive }) => cx('flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[12.8px] font-medium transition', isActive ? 'bg-soft font-semibold text-maroon' : 'text-[#4A454B] hover:bg-canvas hover:text-ink')}
                    >
                      <it.icon size={16} />
                      <span className="flex-1">{it.label}</span>
                      {n > 0 && (
                        <span className={cx('min-w-5 rounded-full px-1.5 text-center text-[10.5px] font-bold', it.badgeTone === 'gold' ? 'bg-gold-l text-gold-ink' : it.badgeTone === 'err' ? 'bg-err-bg text-err' : 'bg-maroon text-white')}>{n}</span>
                      )}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

export function Sidebar() {
  const { user, signOut } = useAuth()
  const site = publicUrl('/')
  return (
    <aside className="sticky top-0 hidden h-dvh w-[236px] flex-none flex-col border-r border-line bg-white lg:flex">
      <div className="px-4 py-4"><Brand /></div>
      <div className="scroll-thin flex-1 overflow-y-auto px-3 pb-4"><SidebarNav /></div>
      {site && (
        <a href={site} target="_blank" rel="noopener noreferrer" className="mx-3 mb-2 flex items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-[12px] font-medium text-[#4A454B] hover:bg-canvas">
          <ExternalLink size={14} />View public website
        </a>
      )}
      <div className="flex items-center gap-2.5 border-t border-line px-4 py-3">
        <Avatar name={user?.name} />
        <div className="min-w-0 flex-1 leading-tight">
          <b className="block truncate text-[12.5px]">{user?.name}</b>
          <span className="text-[11px] text-mute">{ROLES[user?.role]}</span>
        </div>
        <button type="button" onClick={signOut} aria-label="Sign out" title="Sign out" className="rounded-lg p-1.5 text-mute hover:bg-canvas hover:text-err"><LogOut size={16} /></button>
      </div>
    </aside>
  )
}
