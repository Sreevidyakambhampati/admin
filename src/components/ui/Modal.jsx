import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { Button } from './Button'
import { cx } from '../../utils/format'

/** Accessible dialog: focus moves inside, Tab is trapped, Esc and backdrop close it. */
export function Modal({ open, onClose, title, description, children, footer, size = 'md', dismissable = true }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    const t = setTimeout(() => {
      const first = ref.current?.querySelector('[data-autofocus], input, textarea, select, button:not([data-close])')
      first?.focus()
    }, 30)
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissable) onClose()
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')
        if (!f.length) return
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [open, onClose, dismissable])

  const width = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size]

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#1E1618]/45" onClick={dismissable ? onClose : undefined} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className={cx('relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-modal sm:rounded-2xl', width)}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h2 id="modal-title" className="text-[16px] font-semibold">{title}</h2>
                {description && <p className="mt-0.5 text-[12.5px] text-mute">{description}</p>}
              </div>
              {dismissable && <button type="button" data-close onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-mute hover:bg-canvas"><X size={18} /></button>}
            </div>
            <div className="scroll-thin flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>
            {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-[#FCFBFB] px-5 py-3.5 sm:px-6">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

const ConfirmContext = createContext(null)

/** useConfirm() returns confirm({ title, message, confirmLabel, danger }) -> Promise<boolean>. */
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null)
  const resolver = useRef(null)

  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve
    setState(opts)
  }), [])

  const close = (result) => {
    resolver.current?.(result)
    setState(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(false)}
        size="sm"
        title={state?.title}
        description={state?.message}
        footer={
          <>
            <Button variant="ghost" onClick={() => close(false)}>{state?.cancelLabel || 'Cancel'}</Button>
            <Button variant={state?.danger ? 'dangerSolid' : 'primary'} onClick={() => close(true)} data-autofocus>{state?.confirmLabel || 'Confirm'}</Button>
          </>
        }
      >
        {state?.body || <p className="text-[12.5px] text-mute">{state?.danger ? 'This cannot be undone.' : 'Please confirm to continue.'}</p>}
      </Modal>
    </ConfirmContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider')
  return ctx
}
