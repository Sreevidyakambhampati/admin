import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { cx } from '../../utils/format'

export function Card({ children, className = '', ...rest }) {
  return <div className={cx('panel', className)} {...rest}>{children}</div>
}

export function CardHeader({ title, action, children, className = '' }) {
  return (
    <div className={cx('flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-[18px]', className)}>
      <h2 className="text-[13.5px] font-semibold">{title}</h2>
      {children}
      {action}
    </div>
  )
}

export function CardLink({ to, children }) {
  return <Link to={to} className="text-[12px] font-semibold text-maroon hover:underline">{children}</Link>
}

export function PageHeader({ title, description, crumbs, actions, className = '' }) {
  return (
    <div className={cx('mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1 text-[12px] text-mute">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight size={12} />}
                {c.to ? <Link to={c.to} className="hover:text-maroon">{c.label}</Link> : <span>{c.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-[21px] font-semibold tracking-[-0.01em]">{title}</h1>
        {description && <p className="mt-0.5 text-[12.5px] text-mute">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Tabs({ tabs, value, onChange, className = '' }) {
  return (
    <div role="tablist" className={cx('scroll-thin mb-4 flex gap-5 overflow-x-auto border-b border-line', className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx('-mb-px flex flex-none items-center gap-1.5 border-b-2 pb-2.5 text-[12.8px] font-medium transition', value === t.value ? 'border-maroon font-semibold text-ink' : 'border-transparent text-mute hover:text-ink')}
        >
          {t.icon && <t.icon size={14} />}
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-[#F1EFF0] px-1.5 text-[10.5px] text-mute">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Avatar({ name = '', size = 'md', className = '' }) {
  const palette = ['from-[#C9A58E] to-[#8D6A57]', 'from-[#9FB1C4] to-[#5F7590]', 'from-[#B8C7A6] to-[#6E8456]', 'from-[#D9B7A3] to-[#A36D5B]', 'from-[#C4B2D2] to-[#7D6492]']
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length
  const dims = { xs: 'h-[22px] w-[22px] text-[9px]', sm: 'h-[26px] w-[26px] text-[10px]', md: 'h-[34px] w-[34px] text-[12px]' }[size]
  const init = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
  return <span aria-hidden="true" className={cx('grid flex-none place-items-center rounded-full bg-gradient-to-br font-semibold text-white', palette[idx], dims, className)}>{init}</span>
}
