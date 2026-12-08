import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarClock, Check, Hash, ImagePlus, Link2, Loader2, MapPin, Save, Send, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Card, CardHeader, PageHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Field, Input, Segmented, Select, Textarea } from '../../components/ui/Form'
import { Callout, ErrorState, PageLoading, StatusBadge } from '../../components/ui/Feedback'
import { PLATFORMS, PUBLISH_TARGETS, Photo, PlatformIcon } from '../../components/ui/Media'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { useBadges } from '../../context/BadgeContext'
import { profileRepo, socialAccountsRepo, socialRepo, uploadsRepo } from '../../services/repositories'
import { UPDATE_CATEGORIES } from '../../config/constants'
import { isLocalMode } from '../../config/env'
import { cx, fmtDateTime } from '../../utils/format'

const blank = { id: null, caption: '', hashtags: '', location: '', link: '', mediaUrl: '', mediaTone: 'scene', platforms: ['instagram', 'facebook', 'website'], custom: {}, ratio: '4:5' }

/** X counts every link as 23 characters. */
const xLength = (text) => text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length
export function composeText(post, platform) {
  const base = post.custom?.[platform]?.caption || post.caption
  return [base.trim(), post.hashtags.trim(), platform !== 'instagram' ? post.link.trim() : ''].filter(Boolean).join('\n\n')
}

function validate(post, accounts) {
  const issues = []
  if (!post.platforms.length) issues.push({ level: 'err', text: 'Choose at least one destination.' })
  if (!post.caption.trim()) issues.push({ level: 'err', text: 'Write a caption.' })
  if (post.link && !/^https?:\/\/\S+$/.test(post.link)) issues.push({ level: 'err', text: 'The link must be a full URL starting with https://' })
  post.platforms.forEach((p) => {
    const meta = PLATFORMS[p]
    const text = composeText(post, p)
    const len = p === 'x' ? xLength(text) : text.length
    if (len > meta.limit) issues.push({ level: 'err', platform: p, text: `${meta.label}: ${len}/${meta.limit} characters. Shorten it or add a custom caption.` })
    if (meta.needsMedia && !post.mediaUrl) issues.push({ level: 'err', platform: p, text: `${meta.label} needs an image.` })
    if (p === 'instagram' && (post.hashtags.match(/#/g) || []).length > 30) issues.push({ level: 'err', platform: p, text: 'Instagram allows up to 30 hashtags.' })
    if (p === 'website' && !(post.custom?.website?.title || post.caption.split(/[.!?\n]/)[0]).trim()) issues.push({ level: 'err', platform: p, text: 'Website update needs a title.' })
    const acc = accounts.find((a) => a.platform === p)
    if (p !== 'website' && acc && acc.status !== 'connected') issues.push({ level: 'warn', platform: p, text: `${meta.label} is ${acc.status === 'expired' ? 'expired' : 'not connected'} — this destination will fail.` })
    if (p === 'whatsappChannel') issues.push({ level: 'info', platform: p, text: 'WhatsApp Channel posts wait for Super Admin approval, then the team posts them manually in the official channel.' })
  })
  return issues
}

function Preview({ post, platform, profile }) {
  const text = composeText(post, platform)
  const name = profile?.nameEn || 'Official account'
  const ratioCls = { '4:5': 'aspect-[4/5]', '1:1': 'aspect-square', '1.91:1': 'aspect-[1.91/1]', '16:9': 'aspect-video', Original: 'aspect-[4/3]' }[post.custom?.[platform]?.ratio || (platform === 'instagram' ? post.ratio : PLATFORMS[platform].ratios[0])] || 'aspect-[4/3]'
  if (platform === 'website') {
    return (
      <article className="overflow-hidden rounded-xl border border-line bg-ivory">
        {post.mediaUrl && <Photo src={post.mediaUrl} tone={post.mediaTone} className="aspect-video" />}
        <div className="p-4">
          <p className="text-[10.5px] font-semibold tracking-[0.14em] text-burg uppercase">{post.custom?.website?.category || 'Announcement'}</p>
          <h3 className="font-serif text-[22px] leading-tight font-semibold">{post.custom?.website?.title || post.caption.split(/[.!?\n]/)[0] || 'Title'}</h3>
          <p className="mt-2 line-clamp-4 text-[12.5px] whitespace-pre-line text-mute">{post.custom?.website?.caption || post.caption}</p>
        </div>
      </article>
    )
  }
  return (
    <article className={cx('overflow-hidden rounded-xl border border-line bg-white', platform === 'whatsappChannel' && 'bg-[#EFEAE2] p-3')}>
      <div className={cx('flex items-center gap-2 px-3 py-2.5', platform === 'whatsappChannel' && 'px-0 pt-0')}>
        <Photo src={profile?.portraitUrl} tone="person" className="h-8 w-8 rounded-full" />
        <div className="leading-tight"><b className="text-[12.5px]">{name}</b><span className="block text-[10.5px] text-mute">{post.location || 'Just now'}</span></div>
      </div>
      <div className={cx(platform === 'whatsappChannel' && 'overflow-hidden rounded-lg bg-white')}>
        {platform !== 'instagram' && <p className="px-3 pb-2 text-[12.5px] whitespace-pre-line">{text || 'Your caption…'}</p>}
        {post.mediaUrl || PLATFORMS[platform].needsMedia ? <Photo src={post.mediaUrl} tone={post.mediaTone} className={ratioCls} /> : null}
        {platform === 'instagram' && <p className="px-3 py-2.5 text-[12.5px] whitespace-pre-line"><b>{name.split(' ')[0].toLowerCase()}</b> {text || 'Your caption…'}</p>}
      </div>
    </article>
  )
}

export default function Publish() {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const { user, can } = useAuth()
  const { refresh } = useBadges()
  const fileRef = useRef(null)
  const draftId = params.get('draft')
  const { status, data, error, reload } = useAsync(() => Promise.all([
    socialAccountsRepo.list(), profileRepo.get(), draftId ? socialRepo.get(draftId) : Promise.resolve(null),
  ]).then(([accounts, profile, draft]) => ({ accounts, profile, draft })), [draftId])
  const [post, setPost] = useState(blank)
  const [tab, setTab] = useState('instagram')
  const [customFor, setCustomFor] = useState('')
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [schedOpen, setSchedOpen] = useState(false)
  const [when, setWhen] = useState(() => { const d = new Date(Date.now() + 2 * 3600000); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16) })

  useEffect(() => {
    if (!data) return
    if (data.draft) {
      const { results: _r, status: _s, ...d } = data.draft
      setPost({ ...blank, ...d, hashtags: d.hashtags || '', location: d.location || '', link: d.link || '' })
    } else if (location.state?.caption) {
      setPost({ ...blank, caption: location.state.caption, mediaUrl: location.state.mediaUrl || '', mediaTone: location.state.mediaTone || 'scene', link: location.state.link || '' })
    }
  }, [data, location.state])

  const issues = useMemo(() => (data ? validate(post, data.accounts) : []), [post, data])
  const blocking = issues.filter((i) => i.level === 'err')
  const activeTab = post.platforms.includes(tab) ? tab : post.platforms[0]

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const set = (patch) => setPost((p) => ({ ...p, ...patch }))
  const setCustom = (platform, patch) => setPost((p) => ({ ...p, custom: { ...p.custom, [platform]: { ...p.custom?.[platform], ...patch } } }))
  const toggle = (p) => set({ platforms: post.platforms.includes(p) ? post.platforms.filter((x) => x !== p) : [...post.platforms, p] })

  const upload = async (file) => {
    if (!file) return
    setUploading(true)
    try {
      const { url } = await uploadsRepo.uploadImage(file, { maxSize: 1400 })
      set({ mediaUrl: url })
    } catch (e) {
      toast.error('Upload failed', e.message)
    } finally {
      setUploading(false)
    }
  }

  const payload = () => ({ ...post, createdBy: user.name })

  const saveDraft = async () => {
    if (!post.caption.trim() && !post.mediaUrl) { toast.error('Add a caption or image before saving'); return }
    setBusy('draft')
    try {
      const saved = await socialRepo.saveDraft(payload())
      set({ id: saved.id })
      toast.success('Draft saved', null, { label: 'View in history', onClick: () => navigate(`/social/history/${saved.id}`) })
    } catch (e) {
      toast.error('Could not save draft', e.message)
    } finally {
      setBusy('')
    }
  }

  const schedule = async () => {
    const at = new Date(when)
    if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 5 * 60000) { toast.error('Pick a time at least 5 minutes from now'); return }
    setBusy('schedule')
    try {
      const saved = await socialRepo.schedule(payload(), at.toISOString())
      setSchedOpen(false)
      refresh()
      toast.success(`Scheduled for ${fmtDateTime(at)}`, isLocalMode() ? 'Demo mode: scheduled posts are not sent automatically. Use “Publish now” from history.' : null)
      navigate(`/social/history/${saved.id}`)
    } catch (e) {
      toast.error('Could not schedule', e.message)
    } finally {
      setBusy('')
    }
  }

  const publish = async () => {
    setBusy('publish')
    try {
      const saved = await socialRepo.publish(payload(), user.name)
      setConfirmOpen(false)
      refresh()
      const tone = saved.status === 'published' ? 'success' : saved.status === 'awaiting_approval' || saved.status === 'approved' ? 'info' : 'error'
      toast[tone](saved.status === 'published' ? 'Published' : saved.status === 'awaiting_approval' ? 'Sent — WhatsApp awaiting approval' : 'Some destinations failed', 'Open the post to see each platform’s result.')
      navigate(`/social/history/${saved.id}`)
    } catch (e) {
      toast.error('Publishing failed', e.message)
    } finally {
      setBusy('')
    }
  }

  const canPublish = can('publishSocial')
  const tags = (post.hashtags.match(/#[\p{L}\p{N}_]+/gu) || []).length

  return (
    <Page>
      <PageHeader title="Publish" description="Write once, adapt per platform, and publish or schedule to every official channel."
        actions={<>
          <Button icon={Save} loading={busy === 'draft'} onClick={saveDraft}>Save draft</Button>
          {canPublish && <Button icon={CalendarClock} disabled={!!blocking.length} onClick={() => setSchedOpen(true)}>Schedule</Button>}
          {canPublish && <Button variant="primary" icon={Send} disabled={!!blocking.length} onClick={() => setConfirmOpen(true)}>Publish now</Button>}
        </>} />
      {!canPublish && <Callout tone="info" className="mb-4">Your role can prepare drafts. A Publisher or Super Admin publishes them.</Callout>}
      {isLocalMode() && <Callout tone="warn" className="mb-4"><b>Demo mode:</b> publishing is simulated — nothing is sent to any social network. The “Website Updates” destination does create a real update in this dashboard.</Callout>}

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader title="Post" />
            <div className="flex flex-col gap-4 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative w-full flex-none sm:w-44">
                  <Photo src={post.mediaUrl} tone={post.mediaTone} className="aspect-[4/5] rounded-lg" />
                  {uploading && <div className="absolute inset-0 grid place-items-center rounded-lg bg-white/70"><Loader2 className="animate-spin text-maroon" /></div>}
                  {!post.mediaUrl && !uploading && <button type="button" onClick={() => fileRef.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg text-[12px] font-semibold text-[#5E4A3A] hover:bg-white/30"><ImagePlus size={22} />Add image</button>}
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
                  {post.mediaUrl && (
                    <div className="mt-2 flex gap-1.5">
                      <Button size="sm" icon={Upload} onClick={() => fileRef.current?.click()} className="flex-1">Replace</Button>
                      <Button size="sm" variant="danger" icon={Trash2} onClick={() => set({ mediaUrl: '' })} aria-label="Remove image" />
                    </div>
                  )}
                </div>
                <Field label="Caption" className="flex-1" aside={`${post.caption.length} chars`}>
                  <Textarea rows={9} value={post.caption} onChange={(e) => set({ caption: e.target.value })} placeholder="What would you like to share?" />
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label={<span className="flex items-center gap-1"><Hash size={12} />Hashtags</span>} aside={`${tags}`}><Input value={post.hashtags} onChange={(e) => set({ hashtags: e.target.value })} placeholder="#Community #PublicConnect" /></Field>
                <Field label={<span className="flex items-center gap-1"><MapPin size={12} />Location</span>}><Input value={post.location} onChange={(e) => set({ location: e.target.value })} placeholder="City or venue" /></Field>
                <Field label={<span className="flex items-center gap-1"><Link2 size={12} />Link</span>}><Input value={post.link} onChange={(e) => set({ link: e.target.value.trim() })} placeholder="https://" /></Field>
              </div>
              {post.platforms.includes('instagram') && (
                <Field label="Instagram crop"><Segmented size="sm" value={post.ratio} onChange={(v) => set({ ratio: v })} options={PLATFORMS.instagram.ratios} /></Field>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Destinations" action={<span className="text-[11.5px] text-mute">{post.platforms.length} selected</span>} />
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
              {PUBLISH_TARGETS.map((p) => {
                const meta = PLATFORMS[p]
                const on = post.platforms.includes(p)
                const acc = data.accounts.find((a) => a.platform === p)
                const text = composeText(post, p)
                const len = p === 'x' ? xLength(text) : text.length
                return (
                  <div key={p} className={cx('rounded-xl border p-3 transition', on ? 'border-maroon/40 bg-soft/40' : 'border-line')}>
                    <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(p)} className="flex w-full items-center gap-3 text-left">
                      <PlatformIcon platform={p} size="sm" />
                      <span className="min-w-0 flex-1">
                        <b className="block text-[12.8px]">{meta.label}</b>
                        <span className="text-[11px] text-mute">{p === 'website' ? 'Creates a website update' : acc ? <StatusBadge status={acc.status} /> : 'Not set up'}</span>
                      </span>
                      <span className={cx('grid h-5 w-5 place-items-center rounded-md border', on ? 'border-maroon bg-maroon text-white' : 'border-line-2')}>{on && <Check size={13} />}</span>
                    </button>
                    {on && (
                      <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[11.5px]">
                        <span className={cx('tnum', len > meta.limit ? 'font-semibold text-err' : 'text-mute')}>{len.toLocaleString()} / {meta.limit.toLocaleString()}</span>
                        <button type="button" onClick={() => setCustomFor(customFor === p ? '' : p)} className="font-semibold text-maroon">{post.custom?.[p]?.caption || post.custom?.[p]?.title ? 'Edit custom' : 'Customise'}</button>
                      </div>
                    )}
                    {on && customFor === p && (
                      <div className="mt-2 flex flex-col gap-2">
                        {p === 'website' && <>
                          <Input placeholder="Update title" value={post.custom?.website?.title || ''} onChange={(e) => setCustom('website', { title: e.target.value })} />
                          <Select value={post.custom?.website?.category || 'Announcement'} onChange={(e) => setCustom('website', { category: e.target.value })}>{UPDATE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
                        </>}
                        <Textarea rows={4} placeholder={`Custom text for ${meta.label} (leave empty to use the main caption)`} value={post.custom?.[p]?.caption || ''} onChange={(e) => setCustom(p, { caption: e.target.value })} />
                        {p !== 'instagram' && p !== 'website' && meta.ratios.length > 1 && <Segmented size="sm" value={post.custom?.[p]?.ratio || meta.ratios[0]} onChange={(v) => setCustom(p, { ratio: v })} options={meta.ratios} />}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-5 xl:sticky xl:top-[78px] xl:self-start">
          <Card>
            <CardHeader title="Preview" />
            {post.platforms.length === 0 ? <p className="p-5 text-[12px] text-mute">Choose a destination to preview.</p> : (
              <div className="p-4">
                <div className="scroll-thin mb-3 flex gap-1.5 overflow-x-auto">
                  {post.platforms.map((p) => (
                    <button key={p} type="button" onClick={() => setTab(p)} className={cx('flex flex-none items-center gap-1.5 rounded-full border px-2 py-1 text-[11.5px] font-semibold', activeTab === p ? 'border-maroon bg-soft text-maroon' : 'border-line text-mute')}>
                      <PlatformIcon platform={p} size="xs" />{PLATFORMS[p].label.split(' ')[0]}
                    </button>
                  ))}
                </div>
                <Preview post={post} platform={activeTab} profile={data.profile} />
              </div>
            )}
          </Card>
          {issues.length > 0 && (
            <Card>
              <CardHeader title="Checks" action={<span className={cx('text-[11.5px] font-semibold', blocking.length ? 'text-err' : 'text-ok')}>{blocking.length ? `${blocking.length} to fix` : 'Ready'}</span>} />
              <ul className="flex flex-col gap-2 p-4">
                {issues.map((i, k) => (
                  <li key={k} className={cx('flex gap-2 text-[12px]', i.level === 'err' ? 'text-err' : i.level === 'warn' ? 'text-warn' : 'text-info')}>
                    {i.level === 'info' ? <ShieldCheck size={14} className="mt-0.5 flex-none" /> : <AlertTriangle size={14} className="mt-0.5 flex-none" />}{i.text}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>

      <Modal open={confirmOpen} onClose={() => busy !== 'publish' && setConfirmOpen(false)} size="sm" title="Publish now?"
        footer={<><Button variant="ghost" disabled={busy === 'publish'} onClick={() => setConfirmOpen(false)}>Cancel</Button><Button variant="primary" icon={Send} loading={busy === 'publish'} onClick={publish}>Publish</Button></>}>
        <p className="mb-3 text-[12.5px] text-mute">This post will be sent to:</p>
        <ul className="flex flex-col gap-2">
          {post.platforms.map((p) => <li key={p} className="flex items-center gap-2.5 text-[12.8px]"><PlatformIcon platform={p} size="xs" />{PLATFORMS[p].label}{p === 'whatsappChannel' && <span className="text-[11px] text-gold-ink">· needs approval</span>}</li>)}
        </ul>
        {issues.some((i) => i.level === 'warn') && <Callout tone="warn" className="mt-4">Some destinations are not connected and will fail. You can retry them later from Publishing History.</Callout>}
      </Modal>

      <Modal open={schedOpen} onClose={() => setSchedOpen(false)} size="sm" title="Schedule post"
        footer={<><Button variant="ghost" onClick={() => setSchedOpen(false)}>Cancel</Button><Button variant="primary" icon={CalendarClock} loading={busy === 'schedule'} onClick={schedule}>Schedule</Button></>}>
        <Field label="Publish on"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <p className="mt-2 text-[11.5px] text-mute">Time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}. {isLocalMode() ? 'In demo mode nothing is sent automatically; the backend scheduler does this in production.' : 'The backend sends it at this time.'}</p>
      </Modal>
    </Page>
  )
}
