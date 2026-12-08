import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, Copy, ExternalLink, History as HistoryIcon, Megaphone, MessageSquareX, Pencil, RefreshCw, Send, ShieldCheck, Trash2 } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Card, CardHeader, PageHeader, Tabs } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Field, Select, Textarea } from '../../components/ui/Form'
import { Callout, EmptyState, ErrorState, PageLoading, StatusBadge } from '../../components/ui/Feedback'
import { PLATFORMS, Photo, PlatformIcon } from '../../components/ui/Media'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { SearchBox } from '../../components/ui/Toolbar'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { useBadges } from '../../context/BadgeContext'
import { socialRepo } from '../../services/repositories'
import { composeText } from './Publish'
import { fmtDateTime, relTime } from '../../utils/format'
import { isLocalMode } from '../../config/env'

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'attention', label: 'Needs attention', test: (p) => ['awaiting_approval', 'approved', 'changes_requested', 'partial', 'failed'].includes(p.status) },
  { value: 'published', label: 'Published', test: (p) => p.status === 'published' },
  { value: 'scheduled', label: 'Scheduled', test: (p) => p.status === 'scheduled' },
  { value: 'draft', label: 'Drafts', test: (p) => p.status === 'draft' },
]

export function History() {
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [platform, setPlatform] = useState('')
  const { status, data, error, reload } = useAsync(() => socialRepo.list())

  const sorted = useMemo(() => [...(data || [])].sort((a, b) => (b.sentAt || b.scheduledAt || b.createdAt).localeCompare(a.sentAt || a.scheduledAt || a.createdAt)), [data])
  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const t = TABS.find((x) => x.value === tab)
  const list = sorted.filter((p) => (!t.test || t.test(p)) && (!platform || p.platforms.includes(platform)) && p.caption.toLowerCase().includes(q.toLowerCase()))

  return (
    <Page>
      <PageHeader title="Publishing History" description="Every post, its destinations and the result on each platform." actions={<Button variant="primary" icon={Megaphone} to="/social/publish">New post</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={TABS.map((x) => ({ ...x, count: x.test ? sorted.filter(x.test).length : sorted.length }))} />
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
        <SearchBox value={q} onChange={setQ} placeholder="Search captions" className="sm:w-72" />
        <Select value={platform} onChange={(e) => setPlatform(e.target.value)} className="sm:w-52" aria-label="Platform">
          <option value="">All platforms</option>
          {Object.entries(PLATFORMS).filter(([k]) => k !== 'youtube').map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </div>
      <Card>
        {list.length === 0 ? <EmptyState icon={HistoryIcon} title="No posts here" message="Posts you publish, schedule or save as drafts appear in this list." action={<Button size="sm" to="/social/publish" icon={Megaphone}>Create a post</Button>} /> : (
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.id}>
                <Link to={`/social/history/${p.id}`} className="flex items-center gap-3.5 px-4 py-3 hover:bg-canvas">
                  <Photo src={p.mediaUrl} tone={p.mediaTone} className="h-12 w-12 flex-none rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.8px]">{p.caption || <i className="text-mute">No caption</i>}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {p.platforms.map((pl) => <PlatformIcon key={pl} platform={pl} size="xs" />)}
                      <span className="ml-1.5 text-[11px] text-mute">by {p.createdBy || '—'} · {p.status === 'scheduled' ? `for ${fmtDateTime(p.scheduledAt)}` : relTime(p.sentAt || p.createdAt)}</span>
                    </div>
                  </div>
                  <StatusBadge status={p.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  )
}

export function HistoryDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const { user, can } = useAuth()
  const { refresh } = useBadges()
  const { status, data: post, error, reload, setData } = useAsync(() => socialRepo.get(id), [id])
  const [busy, setBusy] = useState('')
  const [reject, setReject] = useState({ open: false, reason: '' })

  if (status === 'loading' && !post) return <PageLoading />
  if (!post) return <Page><ErrorState title="Post not found" message={error?.message} onRetry={reload} /></Page>

  const run = async (key, fn, success) => {
    setBusy(key)
    try {
      const u = await fn()
      if (u) setData(u)
      refresh()
      if (success) toast.success(success)
      return u
    } catch (e) {
      toast.error('Action failed', e.message)
      return null
    } finally {
      setBusy('')
    }
  }

  const copyWhatsapp = async () => {
    const text = composeText({ ...post, hashtags: post.hashtags || '', link: post.link || '' }, 'whatsappChannel')
    try {
      await navigator.clipboard.writeText(text)
      toast.info('Post text copied', 'Open the official channel in WhatsApp and paste it. Attach the image if there is one.')
    } catch {
      toast.error('Copy failed', 'Select the text manually.')
    }
  }

  const duplicate = async () => {
    const { id: _i, results: _r, status: _s, sentAt: _se, scheduledAt: _sc, createdAt: _c, updatedAt: _u, ...rest } = post
    const copy = await run('dup', () => socialRepo.saveDraft({ ...rest, createdBy: user.name }), 'Duplicated as a draft')
    if (copy) navigate(`/social/publish?draft=${copy.id}`)
  }

  const remove = async () => {
    if (!(await confirm({ title: 'Delete this post from history?', message: post.status === 'published' || post.status === 'partial' ? 'This only removes the record here. Posts already live on social platforms must be deleted there.' : 'The draft or scheduled post will be removed.', confirmLabel: 'Delete', danger: true }))) return
    setBusy('del')
    try {
      await socialRepo.remove(post.id)
      refresh()
      toast.success('Removed from history')
      navigate('/social/history')
    } catch (e) {
      toast.error('Could not delete', e.message)
      setBusy('')
    }
  }

  const publishNow = async () => {
    if (!(await confirm({ title: 'Publish this post now?', message: `It will be sent to ${post.platforms.map((p) => PLATFORMS[p].label).join(', ')}.`, confirmLabel: 'Publish now' }))) return
    run('pub', () => socialRepo.publish({ ...post, hashtags: post.hashtags || '', link: post.link || '' }, user.name), 'Sent')
  }

  const wa = post.results?.whatsappChannel
  const editable = ['draft', 'scheduled'].includes(post.status)

  return (
    <Page className="max-w-[1100px]">
      <PageHeader crumbs={[{ label: 'Publishing History', to: '/social/history' }, { label: 'Post' }]} title="Post details"
        actions={<>
          <StatusBadge status={post.status} />
          {can('deleteContent') && <Button variant="danger" icon={Trash2} loading={busy === 'del'} onClick={remove}>Delete</Button>}
          <Button icon={Copy} loading={busy === 'dup'} onClick={duplicate}>Duplicate</Button>
          {editable && <Button icon={Pencil} to={`/social/publish?draft=${post.id}`}>Edit</Button>}
          {editable && can('publishSocial') && <Button variant="primary" icon={Send} loading={busy === 'pub'} onClick={publishNow}>Publish now</Button>}
        </>} />
      {post.status === 'scheduled' && <Callout tone="info" className="mb-4">Scheduled for <b>{fmtDateTime(post.scheduledAt)}</b>. {isLocalMode() ? 'Demo mode has no background scheduler, so use “Publish now” to try it.' : 'The backend will send it automatically.'}</Callout>}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader title="Destinations" />
            {post.platforms.length === 0 ? <p className="p-4 text-[12px] text-mute">No destinations selected.</p> : (
              <ul className="divide-y divide-line">
                {post.platforms.map((p) => {
                  const r = post.results?.[p]
                  return (
                    <li key={p} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center">
                      <div className="flex flex-1 items-center gap-3">
                        <PlatformIcon platform={p} size="sm" />
                        <div className="min-w-0">
                          <b className="block text-[12.8px]">{PLATFORMS[p].label}</b>
                          <span className="text-[11.5px] text-mute">{r?.message || (post.status === 'scheduled' ? 'Waiting for the scheduled time' : 'Not sent yet')}{r?.at && ` · ${relTime(r.at)}`}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {r && <StatusBadge status={r.status} />}
                        {r?.status === 'failed' && can('publishSocial') && <Button size="sm" icon={RefreshCw} loading={busy === `retry-${p}`} onClick={() => run(`retry-${p}`, () => socialRepo.retry(post.id, p), null)}>Retry</Button>}
                        {r?.status === 'failed' && <Button size="sm" variant="ghost" to="/social/accounts">Accounts</Button>}
                        {p === 'website' && r?.status === 'published' && <Button size="sm" icon={ExternalLink} to="/updates">Updates</Button>}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          {wa && (
            <Card className="border-[#CDEBD8]">
              <CardHeader title="WhatsApp Channel workflow" />
              <div className="flex flex-col gap-3 p-4">
                <ol className="flex flex-col gap-2 text-[12.5px]">
                  {[['Submitted for approval', true], ['Approved by a Super Admin', ['approved', 'published'].includes(wa.status)], ['Posted manually in the official channel', wa.status === 'published']].map(([label, done], i) => (
                    <li key={i} className="flex items-center gap-2"><CheckCircle2 size={15} className={done ? 'text-ok' : 'text-line-2'} />{label}</li>
                  ))}
                </ol>
                <Callout tone="info">This system never messages groups or personal chats. WhatsApp Channel updates are posted by an authorised team member in the official channel only.</Callout>
                {wa.status === 'changes_requested' && <Callout tone="warn">Changes requested: {wa.message}</Callout>}
                <div className="flex flex-wrap gap-2">
                  {wa.status === 'awaiting_approval' && can('approveWhatsapp') && <>
                    <Button variant="primary" icon={ShieldCheck} loading={busy === 'approve'} onClick={() => run('approve', () => socialRepo.approveWhatsapp(post.id, user.name), 'Approved')}>Approve</Button>
                    <Button variant="danger" icon={MessageSquareX} onClick={() => setReject({ open: true, reason: '' })}>Request changes</Button>
                  </>}
                  {wa.status === 'awaiting_approval' && !can('approveWhatsapp') && <p className="text-[12px] text-mute">Waiting for a Super Admin to approve.</p>}
                  {wa.status === 'approved' && <>
                    <Button icon={Copy} onClick={copyWhatsapp}>Copy post text</Button>
                    <Button icon={ExternalLink} href="https://web.whatsapp.com/">Open WhatsApp</Button>
                    <Button variant="success" icon={CheckCircle2} loading={busy === 'posted'} onClick={() => run('posted', () => socialRepo.markWhatsappPosted(post.id), 'Marked as posted')}>Mark as posted</Button>
                  </>}
                </div>
              </div>
            </Card>
          )}
        </div>

        <Card className="h-fit overflow-hidden">
          <Photo src={post.mediaUrl} tone={post.mediaTone} className="aspect-[4/3]" />
          <div className="p-4">
            <p className="text-[13px] whitespace-pre-line">{post.caption}</p>
            {post.hashtags && <p className="mt-2 text-[12.5px] text-info">{post.hashtags}</p>}
            {post.link && <a href={post.link} target="_blank" rel="noopener noreferrer" className="mt-2 block truncate text-[12px] text-maroon underline">{post.link}</a>}
            <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3 text-[11.5px]">
              <dt className="text-mute">Created by</dt><dd>{post.createdBy || '—'}</dd>
              <dt className="text-mute">Created</dt><dd>{fmtDateTime(post.createdAt)}</dd>
              {post.sentAt && <><dt className="text-mute">Sent</dt><dd>{fmtDateTime(post.sentAt)}</dd></>}
              {post.location && <><dt className="text-mute">Location</dt><dd>{post.location}</dd></>}
            </dl>
          </div>
        </Card>
      </div>

      <Modal open={reject.open} onClose={() => setReject({ open: false, reason: '' })} size="sm" title="Request changes"
        footer={<><Button variant="ghost" onClick={() => setReject({ open: false, reason: '' })}>Cancel</Button><Button variant="dangerSolid" loading={busy === 'reject'} disabled={!reject.reason.trim()} onClick={async () => { await run('reject', () => socialRepo.rejectWhatsapp(post.id, reject.reason.trim()), 'Changes requested'); setReject({ open: false, reason: '' }) }}>Send back</Button></>}>
        <Field label="What should change?"><Textarea rows={3} value={reject.reason} onChange={(e) => setReject((r) => ({ ...r, reason: e.target.value }))} /></Field>
      </Modal>
    </Page>
  )
}
