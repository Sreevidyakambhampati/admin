import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)
const S = {
  success: [CheckCircle2, 'bg-ok-bg text-ok'],
  error: [AlertTriangle, 'bg-err-bg text-err'],
  info: [Info, 'bg-info-bg text-info'],
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const n = useRef(0)
  const dismiss = useCallback((id) => setItems((x) => x.filter((t) => t.id !== id)), [])
  const push = useCallback((type, title, message, action) => {
    const id = ++n.current
    setItems((x) => [...x.slice(-3), { id, type, title, message, action }])
    setTimeout(() => dismiss(id), type === 'error' ? 7000 : 4500)
  }, [dismiss])
  const api = useMemo(() => ({
    success: (t, m, a) => push('success', t, m, a),
    error: (t, m, a) => push('error', t, m, a),
    info: (t, m, a) => push('info', t, m, a),
  }), [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-20 z-[90] flex w-[calc(100%-2rem)] max-w-[360px] flex-col gap-2 md:bottom-5">
        <AnimatePresence>
          {items.map((t) => {
            const [Icon, cls] = S[t.type]
            return (
              <motion.div key={t.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-white p-3 shadow-pop">
                <span className={`grid h-[26px] w-[26px] flex-none place-items-center rounded-lg ${cls}`}><Icon size={14} /></span>
                <div className="min-w-0 flex-1 text-[12.5px]">
                  <b className="block text-[13px]">{t.title}</b>
                  {t.message && <span className="text-mute">{t.message}</span>}
                  {t.action && <button type="button" onClick={() => { t.action.onClick(); dismiss(t.id) }} className="mt-1 block font-semibold text-maroon">{t.action.label}</button>}
                </div>
                <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="rounded p-0.5 text-mute hover:bg-canvas"><X size={14} /></button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
