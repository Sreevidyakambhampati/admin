import { useEffect, useState } from 'react'
import { NavLink, useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LogOut, X } from 'lucide-react'
import { Sidebar, SidebarNav, Brand } from './Sidebar'
import { Topbar } from './Topbar'
import { CommandPalette } from './CommandPalette'
import { BOTTOM_TABS } from './nav'
import { BadgeProvider, useBadges } from '../../context/BadgeContext'
import { useAuth } from '../../auth/AuthContext'
import { cx } from '../../utils/format'

function MobileDrawer({ open, onClose }) {
  const { signOut } = useAuth()
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <motion.div className="absolute inset-0 bg-[#1E1618]/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside role="dialog" aria-modal="true" aria-label="Menu" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.22 }} className="absolute inset-y-0 left-0 flex w-[280px] flex-col bg-white shadow-modal">
            <div className="flex items-center justify-between px-4 py-4">
              <Brand />
              <button type="button" onClick={onClose} aria-label="Close menu" className="rounded-lg p-1.5 hover:bg-canvas"><X size={18} /></button>
            </div>
            <div className="scroll-thin flex-1 overflow-y-auto px-3 pb-4"><SidebarNav onNavigate={onClose} /></div>
            <button type="button" onClick={signOut} className="m-3 flex items-center justify-center gap-2 rounded-lg border border-line py-2.5 text-[12.8px] font-semibold text-err"><LogOut size={15} />Sign out</button>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}

function BottomTabs() {
  const { counts } = useBadges()
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {BOTTOM_TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cx('relative flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium', isActive ? 'text-maroon' : 'text-mute')}>
          {t.primary ? <span className="-mt-5 grid h-11 w-11 place-items-center rounded-full bg-maroon text-white shadow-pop"><t.icon size={19} /></span> : <t.icon size={19} />}
          {t.label}
          {t.badge && counts[t.badge] > 0 && <span className="absolute top-1 left-1/2 ml-2 grid h-4 min-w-4 place-items-center rounded-full bg-burg px-1 text-[9px] font-bold text-white">{counts[t.badge]}</span>}
        </NavLink>
      ))}
    </nav>
  )
}

function Shell() {
  const [drawer, setDrawer] = useState(false)
  const [palette, setPalette] = useState(false)
  const location = useLocation()
  const outlet = useOutlet()

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => { setDrawer(false); window.scrollTo(0, 0) }, [location.pathname])

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setDrawer(true)} onSearch={() => setPalette(true)} />
        <main id="main" className="flex-1 pb-24 lg:pb-8">
          <AnimatePresence mode="wait">
            <motion.div key={location.pathname.split('/')[1] || 'home'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
              {outlet}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <MobileDrawer open={drawer} onClose={() => setDrawer(false)} />
      <BottomTabs />
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  )
}

export function AppLayout() {
  return <BadgeProvider><Shell /></BadgeProvider>
}

export function Page({ children, className = '' }) {
  return <div className={cx('mx-auto w-full max-w-[1320px] p-4 sm:p-6 md:p-7', className)}>{children}</div>
}
