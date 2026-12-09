import { AlertTriangle, CheckCircle2, Inbox, Info, RefreshCw, ShieldAlert } from 'lucide-react'
import { Button } from './Button'
import { cx } from '../../utils/format'

const tones = {
  info: 'bg-info-bg text-info',
  warn: 'bg-warn-bg text-warn',
  ok: 'bg-ok-bg text-ok',
  err: 'bg-err-bg text-err',
  violet: 'bg-violet-bg text-violet',
  neutral: 'bg-[#F0EEEE] text-[#5E595F]',
  gold: 'bg-gold-l text-gold-ink',
}

export function Badge({ tone = 'neutral', dot = true, children, className = '' }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', tones[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

const STATUS = {
  // enquiries
  new: ['info', 'New'], pending: ['warn', 'Pending'], in_progress: ['violet', 'In Progress'], resolved: ['ok', 'Resolved'], archived: ['neutral', 'Archived'],
  // content & publishing
  published: ['ok', 'Published'], draft: ['neutral', 'Draft'], scheduled: ['gold', 'Scheduled'], cancelled: ['err', 'Cancelled'],
  failed: ['err', 'Failed'], partial: ['err', 'Partly failed'], awaiting_approval: ['gold', 'Needs approval'], approved: ['info', 'Approved · post manually'], changes_requested: ['warn', 'Changes requested'],
  // appointments
  requested: ['info', 'Requested'], confirmed: ['ok', 'Confirmed'], rejected: ['err', 'Declined'], completed: ['neutral', 'Completed'], no_show: ['warn', 'No-show'],
  // accounts & users
  connected: ['ok', 'Connected'], expired: ['warn', 'Reconnect'], not_connected: ['neutral', 'Not connected'], active: ['ok', 'Active'], invited: ['warn', 'Invited'],
}

export function StatusBadge({ status, label }) {
  const [tone, text] = STATUS[status] || ['neutral', status]
  return <Badge tone={tone}>{label || text}</Badge>
}

export const statusLabel = (s) => STATUS[s]?.[1] || s

export function Spinner({ className = '' }) {
  return <span className={cx('inline-block h-4 w-4 animate-spin rounded-full border-2 border-maroon/20 border-t-maroon', className)} />
}

export function Skeleton({ className = '' }) {
  return <div className={cx('skeleton', className)} />
}

export function LoadingRows({ rows = 5 }) {
  return (
    <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-full" /><Skeleton className="h-3.5 flex-1" /><Skeleton className="h-3.5 w-24" /></div>
      ))}
    </div>
  )
}

export function PageLoading() {
  return (
    <div className="p-6 md:p-7" aria-busy="true">
      <Skeleton className="mb-2 h-6 w-48" />
      <Skeleton className="mb-6 h-3.5 w-72" />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      <Skeleton className="h-72" />
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, message, action, className = '' }) {
  return (
    <div className={cx('flex flex-col items-center gap-2 px-6 py-14 text-center', className)}>
      <span className="mb-1 grid h-12 w-12 place-items-center rounded-2xl bg-soft text-maroon"><Icon size={22} /></span>
      <b className="text-[14px]">{title}</b>
      {message && <p className="max-w-xs text-[12px] text-mute">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', message, onRetry, className = '' }) {
  return (
    <div role="alert" className={cx('flex flex-col items-center gap-2 px-6 py-14 text-center', className)}>
      <span className="mb-1 grid h-12 w-12 place-items-center rounded-2xl bg-err-bg text-err"><AlertTriangle size={22} /></span>
      <b className="text-[14px]">{title}</b>
      {message && <p className="max-w-sm text-[12px] text-mute">{message}</p>}
      {onRetry && <Button size="sm" icon={RefreshCw} onClick={onRetry} className="mt-2">Retry</Button>}
    </div>
  )
}

const calloutIcons = { info: Info, warn: ShieldAlert, ok: CheckCircle2, err: AlertTriangle }
export function Callout({ tone = 'info', children, className = '', icon }) {
  const Icon = icon || calloutIcons[tone]
  const t = { info: 'bg-info-bg text-[#24456B]', warn: 'bg-warn-bg text-[#6E4A0C]', ok: 'bg-ok-bg text-[#1D5A3E]', err: 'bg-err-bg text-[#8E231C]' }[tone]
  return (
    <div className={cx('flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-[12.3px] leading-relaxed', t, className)}>
      <Icon size={15} className="mt-0.5 flex-none" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
