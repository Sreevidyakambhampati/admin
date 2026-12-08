import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { cx } from '../../utils/format'

const variants = {
  primary: 'bg-maroon text-white shadow-[inset_0_-1px_0_rgba(0,0,0,.2),0_1px_2px_rgba(112,35,47,.3)] hover:bg-maroon-800',
  secondary: 'border border-line-2 bg-white text-ink shadow-xs hover:bg-canvas',
  ghost: 'text-[#4A454B] hover:bg-canvas',
  danger: 'border border-[#F0CFCB] bg-white text-err hover:bg-err-bg',
  dangerSolid: 'bg-err text-white hover:brightness-95',
  success: 'border border-line-2 bg-white text-ok shadow-xs hover:bg-ok-bg',
}
const sizes = { sm: 'h-7 px-2.5 text-[12px] gap-1.5', md: 'h-[34px] px-3 text-[12.5px] gap-2', lg: 'h-[42px] px-4.5 text-[13.5px] gap-2' }

export function Button({ variant = 'secondary', size = 'md', to, href, loading, icon: Icon, children, className = '', disabled, type = 'button', ...rest }) {
  const cls = cx('inline-flex items-center justify-center rounded-lg font-semibold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-50', variants[variant], sizes[size], className)
  const iconSize = size === 'lg' ? 16 : 15
  const content = (
    <>
      {loading ? <Loader2 size={iconSize} className="animate-spin" /> : Icon ? <Icon size={iconSize} /> : null}
      {children}
    </>
  )
  if (to) return <Link to={to} className={cls} {...rest}>{content}</Link>
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls} {...rest}>{content}</a>
  return <button type={type} className={cls} disabled={disabled || loading} {...rest}>{content}</button>
}

export function IconButton({ icon: Icon, label, onClick, className = '', size = 16, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={cx('grid h-8 w-8 place-items-center rounded-lg text-[#5E595F] transition hover:bg-canvas disabled:opacity-40', className)} {...rest}>
      <Icon size={size} />
    </button>
  )
}
