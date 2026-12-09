import { useEffect, useState } from 'react'
import { ExternalLink, Link2, RefreshCw, Save, Unlink } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { PageHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Field, Input } from '../../components/ui/Form'
import { Callout, ErrorState, PageLoading, StatusBadge } from '../../components/ui/Feedback'
import { PLATFORMS, PlatformIcon } from '../../components/ui/Media'
import { useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { profileRepo, socialAccountsRepo } from '../../services/repositories'
import { env, isLocalMode } from '../../config/env'

const ORDER = ['instagram', 'facebook', 'youtube', 'x', 'linkedin', 'whatsappChannel']
const HELP = {
  instagram: 'Instagram Graph API via a linked Facebook Page (Business or Creator account).',
  facebook: 'Facebook Page publishing through the Graph API.',
  youtube: 'Used for links and the website’s video section. Upload videos in YouTube Studio.',
  x: 'X API (paid tier may be required for posting).',
  linkedin: 'LinkedIn Pages / Community Management API.',
  whatsappChannel: 'Official WhatsApp Channel. Posts are approved here and then published manually by the team in WhatsApp.',
}
const isUrl = (v) => !v || /^https:\/\/\S+$/.test(v)

export default function SocialAccounts() {
  const toast = useToast()
  const confirm = useConfirm()
  const { can } = useAuth()
  const { status, data, error, reload, setData } = useAsync(() => Promise.all([socialAccountsRepo.list(), profileRepo.get(), socialAccountsRepo.mode().catch(() => null)]).then(([accounts, profile, mode]) => ({ accounts, profile, mode })))
  const [links, setLinks] = useState({ social: {}, socialHandles: {} })
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState('')

  useEffect(() => { if (data) setLinks({ social: { ...data.profile.social }, socialHandles: { ...data.profile.socialHandles } }) }, [data])

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const dirty = JSON.stringify(links.social) !== JSON.stringify(data.profile.social) || JSON.stringify(links.socialHandles) !== JSON.stringify(data.profile.socialHandles)
  const bad = ORDER.filter((p) => !isUrl(links.social[p]))
  const manage = can('manageSettings')

  const saveLinks = async () => {
    if (bad.length) { toast.error('Fix the links', 'Profile links must start with https://'); return }
    setSaving(true)
    try {
      const profile = await profileRepo.update(links)
      setData((d) => ({ ...d, profile }))
      toast.success('Social links saved', 'They appear in the website header, footer and Social Media page after export.')
    } catch (e) {
      toast.error('Could not save links', e.message)
    } finally {
      setSaving(false)
    }
  }

  const setStatus = async (acc, next) => {
    if (next === 'not_connected' && !(await confirm({ title: `Disconnect ${PLATFORMS[acc.platform].label}?`, message: 'Scheduled posts for this platform will fail until it is connected again.', confirmLabel: 'Disconnect', danger: true }))) return
    setBusy(acc.id)
    try {
      let saved
      if (next === 'connected') {
        const res = await socialAccountsRepo.connect(acc.id)
        // A real platform connection would answer with an OAuth URL to open; the server says 501 until that is configured.
        if (res.authorizeUrl) { window.location.href = res.authorizeUrl; return }
        saved = res.account
        toast.success('Connected (simulated)', 'Test connection only — nothing will be posted to the real account.')
      } else {
        saved = await socialAccountsRepo.disconnect(acc.id)
        toast.success('Disconnected')
      }
      setData((d) => ({ ...d, accounts: d.accounts.map((a) => (a.id === saved.id ? saved : a)) }))
    } catch (e) {
      toast.error('Could not update account', e.message)
    } finally {
      setBusy('')
    }
  }

  const accounts = ORDER.map((p) => data.accounts.find((a) => a.platform === p) || { id: p, platform: p, status: 'not_connected' })

  return (
    <Page className="max-w-[1100px]">
      <PageHeader title="Social Accounts" description="Public profile links for the website and publishing connections for the Publish module."
        actions={manage && <Button variant="primary" icon={Save} loading={saving} disabled={!dirty} onClick={saveLinks}>Save links</Button>} />
      {isLocalMode() ? (
        <Callout tone="warn" className="mb-5"><b>Demo mode:</b> “Connect” only changes a status flag so you can explore the workflow. No account is linked and nothing is posted. Real connections use OAuth on the backend, which keeps access tokens server-side.</Callout>
      ) : data.mode?.publishMode === 'simulate' ? (
        <Callout tone="warn" className="mb-5"><b>Simulation mode (server):</b> “Connect” creates a test connection and posts are only simulated — nothing reaches Instagram, Facebook, X or LinkedIn. Website Updates are real. Real publishing needs each platform’s approved developer app configured on the server.</Callout>
      ) : (
        <Callout tone="info" className="mb-5">Connecting goes through the platform’s own sign-in via the server. Access tokens never reach this browser.</Callout>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {accounts.map((acc) => {
          const meta = PLATFORMS[acc.platform]
          const url = links.social[acc.platform] || ''
          const publishable = acc.platform !== 'youtube'
          return (
            <section key={acc.platform} className="panel flex flex-col p-4">
              <div className="flex items-start gap-3">
                <PlatformIcon platform={acc.platform} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><b className="text-[14px]">{meta.label}</b>{publishable && <StatusBadge status={acc.status} />}</div>
                  <p className="mt-0.5 text-[11.5px] text-mute">{HELP[acc.platform]}</p>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_150px]">
                <Field label="Public profile URL" error={isUrl(url) ? null : 'Must start with https://'}>
                  <Input value={url} disabled={!manage} placeholder="https://… (official account only)" onChange={(e) => setLinks((l) => ({ ...l, social: { ...l.social, [acc.platform]: e.target.value.trim() } }))} error={!isUrl(url)} />
                </Field>
                <Field label="Display handle">
                  <Input value={links.socialHandles[acc.platform] || ''} disabled={!manage} placeholder="@handle" onChange={(e) => setLinks((l) => ({ ...l, socialHandles: { ...l.socialHandles, [acc.platform]: e.target.value } }))} />
                </Field>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
                {url && isUrl(url) && <Button size="sm" icon={ExternalLink} href={url}>Open</Button>}
                {publishable && manage && (acc.status === 'connected'
                  ? <Button size="sm" variant="danger" icon={Unlink} loading={busy === acc.id} onClick={() => setStatus(acc, 'not_connected')}>Disconnect</Button>
                  : <Button size="sm" variant="primary" icon={acc.status === 'expired' ? RefreshCw : Link2} loading={busy === acc.id} onClick={() => setStatus(acc, 'connected')}>{acc.status === 'expired' ? 'Reconnect' : 'Connect'}</Button>)}
              </div>
            </section>
          )
        })}
      </div>
      <p className="mt-4 text-[11.5px] text-mute">Leave a link empty to hide that platform on the public website. Add only official accounts.</p>
    </Page>
  )
}
