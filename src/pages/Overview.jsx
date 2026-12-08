import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowUpRight, CalendarDays, FileText, Image, Inbox, Megaphone, Plus } from 'lucide-react'
import { Page } from '../components/layout/AppLayout'
import { Card, CardHeader, CardLink, PageHeader } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Callout, EmptyState, ErrorState, PageLoading, StatusBadge } from '../components/ui/Feedback'
import { PlatformIcon, Photo } from '../components/ui/Media'
import { useAsync } from '../utils/useAsync'
import { useAuth } from '../auth/AuthContext'
import { enquiriesRepo, eventsRepo, socialRepo, updatesRepo, contentRepo } from '../services/repositories'
import { isLocalMode } from '../config/env'
import { dayNum, fmtTime, isOverdue, monthShort, parseDate, relTime, todayIso } from '../utils/format'

function daysUntil(date) {
  const d = Math.round((parseDate(date) - parseDate(todayIso())) / 86400000)
  return d <= 0 ? 'Today' : d === 1 ? 'Tomorrow' : `in ${d} days`
}

function Sparkline({ values }) {
  const max = Math.max(1, ...values)
  const w = 220
  const h = 44
  const step = w / (values.length - 1 || 1)
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - (v / max) * (h - 6) - 3).toFixed(1)}`)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-11 w-full" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,${h} ${pts.join(' ')} ${w},${h}`} fill="#70232F" opacity="0.08" />
      <polyline points={pts.join(' ')} fill="none" stroke="#70232F" strokeWidth="1.8" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function Kpi({ icon: Icon, label, value, sub, to, tone = 'bg-soft text-maroon', children }) {
  return (
    <Link to={to} className="panel group flex flex-col gap-2 p-4 transition hover:border-line-2 hover:shadow-pop">
      <div className="flex items-center justify-between">
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${tone}`}><Icon size={16} /></span>
        <ArrowUpRight size={15} className="text-faint transition group-hover:text-maroon" />
      </div>
      <div>
        <p className="text-[12px] text-mute">{label}</p>
        <p className="tnum text-[26px] leading-tight font-semibold">{value}</p>
        {sub && <p className="text-[11.5px] text-mute">{sub}</p>}
      </div>
      {children}
    </Link>
  )
}

export default function Overview() {
  const { user, can } = useAuth()
  const { status, data, error, reload } = useAsync(() => Promise.all([enquiriesRepo.list(), eventsRepo.list(), updatesRepo.list(), socialRepo.list()]))

  const stats = useMemo(() => {
    if (!data) return null
    const [enq, events, updates, posts] = data
    const today = todayIso()
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date()
      d.setDate(d.getDate() - (13 - i))
      return d.toDateString()
    })
    const spark = days.map((d) => enq.filter((q) => new Date(q.createdAt).toDateString() === d).length)
    const byPurpose = Object.entries(enq.reduce((a, q) => ({ ...a, [q.purpose]: (a[q.purpose] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])
    const upcoming = events.filter((e) => e.status === 'published' && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))
    const weekAgo = Date.now() - 7 * 86400000
    return {
      open: enq.filter((q) => ['new', 'pending', 'in_progress'].includes(q.status)).length,
      fresh: enq.filter((q) => q.status === 'new').length,
      overdue: enq.filter((q) => isOverdue(q)).length,
      spark,
      byPurpose,
      upcoming,
      published: updates.filter((u) => u.status === 'published').length,
      scheduledUpdates: updates.filter((u) => u.status === 'scheduled').length,
      postsWeek: posts.filter((p) => p.sentAt && new Date(p.sentAt).getTime() > weekAgo).length,
      needsAttention: posts.filter((p) => ['awaiting_approval', 'changes_requested', 'partial', 'failed'].includes(p.status)),
      recentEnq: [...enq].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
      recentPosts: [...posts].sort((a, b) => (b.sentAt || b.createdAt).localeCompare(a.sentAt || a.createdAt)).slice(0, 4),
      total: enq.length,
    }
  }, [data])

  if (status === 'loading') return <PageLoading />
  if (status === 'error' && !data) return <Page><ErrorState message={error.message} onRetry={reload} /></Page>

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const maxPurpose = Math.max(1, ...stats.byPurpose.map((x) => x[1]))

  return (
    <Page>
      <PageHeader
        title={`${greet}, ${user?.name?.split(' ')[0] || 'there'}`}
        description="Here is what needs your attention today."
        actions={<>
          {can('editContent') && <Button to="/events/new" icon={Plus}>New event</Button>}
          {can('publishSocial') && <Button to="/social/publish" variant="primary" icon={Megaphone}>Create post</Button>}
        </>}
      />

      {isLocalMode() && (
        <Callout tone="warn" className="mb-5">
          <b>Local demo data.</b> Changes are saved in this browser only ({contentRepo.storageKb()} KB used) and are not visible to anyone else. To update the public website, export <code>content.json</code> from <Link to="/settings?tab=data" className="font-semibold underline">Settings → Data</Link>.
        </Callout>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi icon={Inbox} label="Open enquiries" value={stats.open} sub={`${stats.fresh} new · ${stats.overdue} overdue`} to="/enquiries">
          <Sparkline values={stats.spark} />
        </Kpi>
        <Kpi icon={CalendarDays} label="Upcoming events" value={stats.upcoming.length} sub={stats.upcoming[0] ? `Next: ${stats.upcoming[0].title}` : 'None scheduled'} to="/events" tone="bg-gold-l text-gold-ink" />
        <Kpi icon={FileText} label="Published updates" value={stats.published} sub={`${stats.scheduledUpdates} scheduled`} to="/updates" tone="bg-info-bg text-info" />
        <Kpi icon={Megaphone} label="Posts this week" value={stats.postsWeek} sub={`${stats.needsAttention.length} need attention`} to="/social/history" tone="bg-ok-bg text-ok" />
      </div>

      {stats.needsAttention.length > 0 && (
        <Card className="mb-5 border-[#F0D9A8] bg-[#FFFBF2]">
          <div className="flex flex-col gap-2 p-4">
            <b className="flex items-center gap-2 text-[13px] text-warn"><AlertTriangle size={15} />Needs attention</b>
            {stats.needsAttention.map((p) => (
              <Link key={p.id} to={`/social/history/${p.id}`} className="flex items-center gap-3 rounded-lg bg-white px-3 py-2 text-[12.5px] hover:shadow-xs">
                <StatusBadge status={p.status} />
                <span className="flex-1 truncate">{p.caption}</span>
                <span className="text-[11.5px] text-mute">{relTime(p.sentAt || p.createdAt)}</span>
              </Link>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
        <Card>
          <CardHeader title="Recent enquiries" action={<CardLink to="/enquiries">View all</CardLink>} />
          {stats.recentEnq.length === 0 ? <EmptyState title="No enquiries yet" message="Messages sent from the public Connect form will appear here." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[12.5px]">
                <thead className="text-[11px] tracking-wide text-mute uppercase">
                  <tr className="border-b border-line"><th className="px-4 py-2.5 font-semibold">From</th><th className="px-2 py-2.5 font-semibold">Subject</th><th className="px-2 py-2.5 font-semibold">Status</th><th className="px-4 py-2.5 text-right font-semibold">Received</th></tr>
                </thead>
                <tbody>
                  {stats.recentEnq.map((q) => (
                    <tr key={q.id} className="border-b border-line last:border-0 hover:bg-canvas">
                      <td className="px-4 py-2.5"><Link to={`/enquiries/${q.id}`} className="font-semibold hover:text-maroon">{q.name}</Link><span className="block text-[11px] text-mute">{q.district}</span></td>
                      <td className="max-w-[260px] truncate px-2 py-2.5">{q.subject}<span className="block text-[11px] text-mute">{q.purpose}</span></td>
                      <td className="px-2 py-2.5"><StatusBadge status={q.status} /></td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap text-mute">{relTime(q.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Enquiries by purpose" action={<span className="text-[11.5px] text-mute">{stats.total} total</span>} />
          <div className="flex flex-col gap-3 p-4">
            {stats.byPurpose.length === 0 && <p className="text-[12px] text-mute">No data yet.</p>}
            {stats.byPurpose.map(([k, v]) => (
              <Link key={k} to={`/enquiries?purpose=${encodeURIComponent(k)}`} className="group">
                <div className="mb-1 flex justify-between text-[12px]"><span className="group-hover:text-maroon">{k}</span><b className="tnum">{v}</b></div>
                <div className="h-2 overflow-hidden rounded-full bg-[#F1EEEF]"><div className="h-full rounded-full bg-maroon/80" style={{ width: `${(v / maxPurpose) * 100}%` }} /></div>
              </Link>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Upcoming events" action={<CardLink to="/events">Manage</CardLink>} />
          {stats.upcoming.length === 0 ? <EmptyState icon={CalendarDays} title="No upcoming events" action={can('editContent') && <Button size="sm" to="/events/new" icon={Plus}>Add event</Button>} /> : (
            <ul className="divide-y divide-line">
              {stats.upcoming.slice(0, 4).map((e) => (
                <li key={e.id}>
                  <Link to={`/events/${e.id}`} className="flex items-center gap-3.5 px-4 py-3 hover:bg-canvas">
                    <span className="flex w-11 flex-none flex-col items-center rounded-lg border border-line py-1 leading-none"><span className="text-[10px] font-bold text-burg">{monthShort(e.date)}</span><span className="text-[18px] font-semibold">{dayNum(e.date)}</span></span>
                    <span className="min-w-0 flex-1"><b className="block truncate text-[12.8px]">{e.title}</b><span className="text-[11.5px] text-mute">{fmtTime(e.startTime)} · {e.venue}, {e.city}</span></span>
                    <span className="text-[11px] whitespace-nowrap text-mute">{daysUntil(e.date)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent publishing" action={<CardLink to="/social/history">History</CardLink>} />
          {stats.recentPosts.length === 0 ? <EmptyState icon={Megaphone} title="Nothing published yet" /> : (
            <ul className="divide-y divide-line">
              {stats.recentPosts.map((p) => (
                <li key={p.id}>
                  <Link to={`/social/history/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas">
                    <Photo src={p.mediaUrl} tone={p.mediaTone} className="h-10 w-10 flex-none rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px]">{p.caption}</span>
                      <span className="mt-1 flex gap-1">{p.platforms.map((pl) => <PlatformIcon key={pl} platform={pl} size="xs" />)}</span>
                    </span>
                    <StatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {can('editContent') && (
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ['/updates/new', 'Write an update', FileText],
            ['/gallery?upload=1', 'Upload photos', Image],
            ['/events/new', 'Add an event', CalendarDays],
            ['/enquiries?folder=overdue', 'Overdue enquiries', AlertTriangle],
          ].map(([to, label, Icon]) => (
            <Link key={to} to={to} className="panel flex items-center gap-3 p-3.5 text-[12.8px] font-semibold hover:border-maroon/30 hover:text-maroon"><Icon size={17} className="text-maroon" />{label}</Link>
          ))}
        </div>
      )}
    </Page>
  )
}
