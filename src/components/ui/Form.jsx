import { AlertCircle } from 'lucide-react'
import { cx } from '../../utils/format'

export const inputBase = 'w-full rounded-lg border border-line-2 bg-white px-3 text-[12.8px] text-ink shadow-xs outline-none transition placeholder:text-[#A39DA4] focus:border-maroon focus:ring-3 focus:ring-maroon/15 disabled:bg-canvas disabled:text-faint'
const errCls = 'border-err! ring-3 ring-err/10'

export function Field({ label, hint, error, htmlFor, children, className = '', aside }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#3E393F]">
          <span>{label}{hint && <span className="ml-1.5 font-normal text-mute">{hint}</span>}</span>
          {aside && <span className="font-normal text-mute">{aside}</span>}
        </label>
      )}
      {children}
      {error && <p role="alert" className="flex items-center gap-1.5 text-[11.5px] text-err"><AlertCircle size={12} />{error}</p>}
    </div>
  )
}

export function Input({ error, className = '', prefix, ...props }) {
  if (prefix) {
    return (
      <div className={cx(inputBase, 'flex h-9 items-center gap-2 px-0 focus-within:border-maroon focus-within:ring-3 focus-within:ring-maroon/15', error && errCls, className)}>
        <span className="flex h-full items-center border-r border-line pr-2 pl-3 text-[12px] whitespace-nowrap text-mute">{prefix}</span>
        <input className="h-full min-w-0 flex-1 bg-transparent pr-3 outline-none" aria-invalid={!!error} {...props} />
      </div>
    )
  }
  return <input className={cx(inputBase, 'h-9', error && errCls, className)} aria-invalid={!!error} {...props} />
}

export function Textarea({ error, className = '', rows = 4, ...props }) {
  return <textarea rows={rows} className={cx(inputBase, 'py-2 leading-relaxed', error && errCls, className)} aria-invalid={!!error} {...props} />
}

export function Select({ error, className = '', children, ...props }) {
  return <select className={cx(inputBase, 'h-9 pr-8', error && errCls, className)} aria-invalid={!!error} {...props}>{children}</select>
}

export function Toggle({ checked, onChange, label, disabled, id }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={!!checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx('relative h-[18px] w-8 flex-none rounded-full transition disabled:opacity-50', checked ? 'bg-maroon' : 'bg-[#D8D4D6]')}
    >
      <span className={cx('absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-all', checked ? 'left-4' : 'left-0.5')} />
    </button>
  )
}

export function Checkbox({ checked, onChange, label, className = '', indeterminate }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={!!checked}
      ref={(el) => { if (el) el.indeterminate = !!indeterminate }}
      onChange={(e) => onChange(e.target.checked)}
      onClick={(e) => e.stopPropagation()}
      className={cx('h-4 w-4 flex-none cursor-pointer rounded accent-maroon', className)}
    />
  )
}

export function Segmented({ options, value, onChange, size = 'md', className = '' }) {
  return (
    <div role="radiogroup" className={cx('inline-flex gap-0.5 rounded-lg bg-[#F1EFF0] p-[3px]', className)}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        const l = typeof o === 'string' ? o : o.label
        const on = v === value
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(v)}
            className={cx('flex items-center gap-1.5 rounded-md font-medium whitespace-nowrap transition', size === 'sm' ? 'px-2 py-1 text-[11.5px]' : 'px-2.5 py-1.5 text-[12px]', on ? 'bg-white font-semibold text-ink shadow-xs' : 'text-[#5E595F] hover:text-ink')}
          >
            {o.icon && <o.icon size={13} />}{l}
          </button>
        )
      })}
    </div>
  )
}

export function FormSection({ title, description, children, className = '' }) {
  return (
    <section className={cx('panel p-5', className)}>
      {title && <h2 className="text-[13px] font-semibold">{title}</h2>}
      {description && <p className="mt-0.5 mb-4 text-[12px] text-mute">{description}</p>}
      {children}
    </section>
  )
}
