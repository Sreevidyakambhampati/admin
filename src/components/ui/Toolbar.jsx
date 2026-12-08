import { Search, X } from 'lucide-react'
import { cx } from '../../utils/format'

export function SearchBox({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <label className={cx('relative flex h-9 items-center', className)}>
      <span className="sr-only">{placeholder}</span>
      <Search size={15} className="pointer-events-none absolute left-3 text-faint" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-full w-full rounded-lg border border-line-2 bg-white pr-8 pl-9 text-[12.8px] shadow-xs outline-none focus:border-maroon focus:ring-3 focus:ring-maroon/15" />
      {value && <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="absolute right-2 rounded p-0.5 text-mute hover:text-ink"><X size={14} /></button>}
    </label>
  )
}

export function Chips({ options, value, onChange, className = '' }) {
  return (
    <div className={cx('scroll-thin flex gap-1.5 overflow-x-auto', className)}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        const l = typeof o === 'string' ? o : o.label
        return (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cx('flex-none rounded-full border px-3 py-1 text-[12px] font-medium whitespace-nowrap transition', value === v ? 'border-maroon bg-maroon text-white' : 'border-line-2 bg-white text-[#4A454B] hover:border-maroon/40')}>
            {l}{o.count !== undefined && <span className="ml-1.5 opacity-70">{o.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

export function BulkBar({ count, onClear, children }) {
  if (!count) return null
  return (
    <div className="sticky bottom-20 z-30 mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl bg-[#231A1C] px-3 py-2 text-[12.5px] text-white shadow-modal lg:bottom-5">
      <b className="px-1">{count} selected</b>
      <span className="h-4 w-px bg-white/20" />
      {children}
      <button type="button" onClick={onClear} className="rounded-md px-2 py-1 text-white/70 hover:bg-white/10 hover:text-white">Clear</button>
    </div>
  )
}

export function BulkAction({ icon: Icon, children, onClick, danger }) {
  return (
    <button type="button" onClick={onClick} className={cx('flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold hover:bg-white/10', danger && 'text-[#FFB4AC]')}>
      {Icon && <Icon size={14} />}{children}
    </button>
  )
}
