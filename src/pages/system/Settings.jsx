import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, Database, Download, Globe, Mail, MessageCircle, RotateCcw, Save, Search, Upload } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Card, CardHeader, PageHeader, Tabs } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, FormSection, Input, Segmented, Textarea, Toggle } from '../../components/ui/Form'
import { Callout, ErrorState, PageLoading } from '../../components/ui/Feedback'
import { useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { useAsync } from '../../utils/useAsync'
import { useUnsavedWarning } from '../../utils/useUnsaved'
import { contentRepo, dataModeLabel, profileRepo, settingsRepo } from '../../services/repositories'
import { downloadJson, readJsonFile } from '../../utils/image'
import { env, isLocalMode, publicUrl } from '../../config/env'

const NAV_LOCKED = ['home', 'contact']

function DataTab() {
  const toast = useToast()
  const confirm = useConfirm()
  const fileRef = useRef(null)
  const [busy, setBusy] = useState('')
  const [kb, setKb] = useState(() => contentRepo.storageKb())

  const exportJson = async () => {
    setBusy('export')
    try {
      const json = await contentRepo.exportPublic()
      downloadJson(json, 'content.json')
      toast.success('content.json downloaded', 'Replace user/public/data/content.json with it and redeploy the public site.')
    } catch (e) {
      toast.error('Export failed', e.message)
    } finally {
      setBusy('')
    }
  }

  const importJson = async (file) => {
    if (!file) return
    try {
      const json = await readJsonFile(file)
      if (!(await confirm({ title: 'Replace website content?', message: 'Profile, settings, journey, services, events, updates and gallery will be replaced with the file’s content. Enquiries, admins and social posts are kept.', confirmLabel: 'Import', danger: true }))) return
      setBusy('import')
      await contentRepo.importPublic(json)
      setKb(contentRepo.storageKb())
      toast.success('Content imported')
    } catch (e) {
      toast.error('Import failed', e.message)
    } finally {
      setBusy('')
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const reset = async () => {
    if (!(await confirm({ title: 'Reset all demo data?', message: 'Every change made in this browser — content, enquiries, posts and uploads — will be replaced with the original sample data.', confirmLabel: 'Reset everything', danger: true }))) return
    setBusy('reset')
    try {
      await contentRepo.resetDemo()
      setKb(contentRepo.storageKb())
      toast.success('Demo data reset')
    } catch (e) {
      toast.error('Reset failed', e.message)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader title="Data source" />
        <div className="flex flex-col gap-3 p-5 text-[12.5px]">
          <div className="flex items-center gap-2"><Database size={15} className="text-maroon" /><b>{dataModeLabel()}</b></div>
          {isLocalMode() ? (
            <Callout tone="warn">
              <b>Temporary browser storage.</b> All dashboard data lives in this browser’s localStorage ({kb} KB of roughly 5,000 KB). It is not a backend: it is not shared with other people or devices, not backed up, and is lost if browser data is cleared. Set <code>VITE_DATA_MODE=api</code> once the backend is ready.
            </Callout>
          ) : (
            <Callout tone="ok">Connected to the backend API. The public website reads live content from <code>/public/site</code>.</Callout>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Publish content to the public website" />
        <div className="flex flex-col gap-4 p-5 text-[12.5px]">
          <ol className="list-decimal space-y-1 pl-5 text-[#4A454B]">
            <li>Download <code>content.json</code> below.</li>
            <li>Replace <code>user/public/data/content.json</code> in the project with it.</li>
            <li>Commit and redeploy the public site (Netlify rebuilds automatically on push).</li>
          </ol>
          <p className="text-mute">Only published events and published or scheduled updates are included. Scheduled updates appear on the site from their publish time.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={Download} loading={busy === 'export'} onClick={exportJson}>Export content.json</Button>
            {isLocalMode() && <Button icon={Upload} loading={busy === 'import'} onClick={() => fileRef.current?.click()}>Import content.json</Button>}
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importJson(e.target.files?.[0])} />
          </div>
        </div>
      </Card>

      {isLocalMode() && (
        <Card className="border-[#F0CFCB]">
          <CardHeader title="Danger zone" />
          <div className="flex flex-col items-start gap-3 p-5 text-[12.5px]">
            <p className="text-mute">Restore the original sample data. Useful after testing.</p>
            <Button variant="danger" icon={RotateCcw} loading={busy === 'reset'} onClick={reset}>Reset demo data</Button>
          </div>
        </Card>
      )}
    </div>
  )
}

export default function Settings() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'general'
  const { status, data, error, reload, setData } = useAsync(() => Promise.all([settingsRepo.get(), profileRepo.get()]).then(([settings, profile]) => ({ settings, profile })))
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (data) setForm({ footerIntro: '', footerIntroTe: '', ...data.settings }) }, [data])
  const dirty = !!form && !!data && JSON.stringify(form) !== JSON.stringify({ footerIntro: '', footerIntroTe: '', ...data.settings })
  useUnsavedWarning(dirty)

  if (status === 'loading' || (data && !form)) return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const errors = {
    metaTitle: !form.metaTitle?.trim() ? 'Site title is required.' : form.metaTitle.length > 70 ? 'Keep it under 70 characters.' : null,
    metaDescription: form.metaDescription?.length > 170 ? 'Keep it under 170 characters.' : null,
    nav: form.nav.some((n) => !n.label.trim()) ? 'Every menu item needs a label.' : null,
  }
  const hasErrors = Object.values(errors).some(Boolean)

  const save = async () => {
    if (hasErrors) { toast.error('Please fix the highlighted fields'); return }
    setSaving(true)
    try {
      const settings = await settingsRepo.update(form)
      setData((d) => ({ ...d, settings }))
      toast.success('Settings saved', 'Export content.json to apply them to the public website.')
    } catch (e) {
      toast.error('Could not save settings', e.message)
    } finally {
      setSaving(false)
    }
  }

  const moveNav = (i, dir) => {
    const nav = [...form.nav]
    const [x] = nav.splice(i, 1)
    nav.splice(i + dir, 0, x)
    set({ nav })
  }

  const site = publicUrl() || 'https://your-site.netlify.app'

  return (
    <Page className="max-w-[1000px]">
      <PageHeader title="Settings" description="Website-wide options, navigation, search appearance and data."
        actions={tab !== 'data' && <>
          <Button icon={RotateCcw} disabled={!dirty} onClick={() => setForm({ footerIntro: '', footerIntroTe: '', ...data.settings })}>Discard</Button>
          <Button variant="primary" icon={Save} loading={saving} disabled={!dirty} onClick={save}>Save settings</Button>
        </>} />
      <Tabs value={tab} onChange={(t) => setParams(t === 'general' ? {} : { tab: t })} tabs={[
        { value: 'general', label: 'General' }, { value: 'navigation', label: 'Navigation' }, { value: 'seo', label: 'SEO' }, { value: 'channels', label: 'Contact channels' }, { value: 'data', label: 'Data' },
      ]} />

      {tab === 'general' && (
        <div className="flex flex-col gap-5">
          <FormSection title="Language" description="Used for first-time visitors. They can switch language at any time.">
            <Segmented value={form.defaultLanguage || 'en'} onChange={(v) => set({ defaultLanguage: v })} options={[{ value: 'en', label: 'English' }, { value: 'te', label: 'తెలుగు' }]} />
          </FormSection>
          <FormSection title="Footer" description="Short line shown under the name in the footer. Leave empty for the default.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="English"><Textarea rows={2} maxLength={200} value={form.footerIntro} onChange={(e) => set({ footerIntro: e.target.value })} /></Field>
              <Field label="Telugu"><Textarea rows={2} maxLength={200} className="font-telugu" value={form.footerIntroTe} onChange={(e) => set({ footerIntroTe: e.target.value })} /></Field>
            </div>
          </FormSection>
        </div>
      )}

      {tab === 'navigation' && (
        <Card>
          <CardHeader title="Main menu" action={<span className="text-[11.5px] text-mute">Home and Contact are always shown</span>} />
          {errors.nav && <Callout tone="err" className="m-4 mb-0">{errors.nav}</Callout>}
          <ul className="divide-y divide-line">
            {form.nav.map((n, i) => (
              <li key={n.key} className="flex items-center gap-3 px-4 py-2.5">
                <div className="flex flex-col">
                  <IconButton icon={ArrowUp} label="Move up" size={13} className="h-6 w-6" disabled={i === 0} onClick={() => moveNav(i, -1)} />
                  <IconButton icon={ArrowDown} label="Move down" size={13} className="h-6 w-6" disabled={i === form.nav.length - 1} onClick={() => moveNav(i, 1)} />
                </div>
                <Input className="max-w-xs" value={n.label} maxLength={24} aria-label={`Label for ${n.key}`} onChange={(e) => set({ nav: form.nav.map((x) => (x.key === n.key ? { ...x, label: e.target.value } : x)) })} error={!n.label.trim()} />
                <span className="hidden flex-1 font-mono text-[11px] text-faint sm:block">{n.key}</span>
                <Toggle checked={n.enabled || NAV_LOCKED.includes(n.key)} disabled={NAV_LOCKED.includes(n.key)} label={`Show ${n.label}`} onChange={(v) => set({ nav: form.nav.map((x) => (x.key === n.key ? { ...x, enabled: v } : x)) })} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {tab === 'seo' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
          <FormSection title="Search & sharing">
            <div className="flex flex-col gap-4">
              <Field label="Site title" error={errors.metaTitle} aside={`${form.metaTitle?.length || 0}/70`}><Input value={form.metaTitle} onChange={(e) => set({ metaTitle: e.target.value })} error={!!errors.metaTitle} /></Field>
              <Field label="Description" error={errors.metaDescription} aside={`${form.metaDescription?.length || 0}/170`}><Textarea rows={3} value={form.metaDescription} onChange={(e) => set({ metaDescription: e.target.value })} error={!!errors.metaDescription} /></Field>
            </div>
          </FormSection>
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-mute uppercase"><Search size={12} />Search result preview</p>
            <div className="panel p-4">
              <p className="flex items-center gap-1.5 text-[11.5px] text-[#4D5156]"><Globe size={12} />{site.replace(/^https?:\/\//, '')}</p>
              <p className="mt-1 truncate text-[17px] text-[#1A0DAB]">{form.metaTitle || 'Site title'}</p>
              <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[#4D5156]">{form.metaDescription || 'Description'}</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'channels' && (
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader title="Where enquiries go" />
            <div className="grid gap-4 p-5 text-[12.5px] sm:grid-cols-2">
              <div className="flex gap-3"><Mail size={17} className="mt-0.5 text-maroon" /><div><b className="block">Office email</b><span className="text-mute">{data.profile.email || 'Not set — add it in Profile'}</span></div></div>
              <div className="flex gap-3"><MessageCircle size={17} className="mt-0.5 text-maroon" /><div><b className="block">WhatsApp (office)</b><span className="text-mute">{data.profile.whatsapp || 'Not set — add it in Profile'}</span></div></div>
            </div>
          </Card>
          <Callout tone="info">
            <b>Email notifications and WhatsApp messaging are backend features.</b> In production the API should email the office for each new enquiry and may send WhatsApp Business template messages <i>only to people who opted in</i>. Nothing here messages groups or personal chats. API keys and tokens belong on the server — never in this dashboard’s environment variables.
          </Callout>
          <Card>
            <CardHeader title="Environment (read-only)" />
            <dl className="grid grid-cols-[160px_1fr] gap-y-2 p-5 text-[12px]">
              <dt className="text-mute">Data mode</dt><dd className="font-mono">{env.dataMode}</dd>
              <dt className="text-mute">API base URL</dt><dd className="font-mono break-all">{env.apiBaseUrl || '—'}</dd>
              <dt className="text-mute">Public site URL</dt><dd className="font-mono break-all">{env.publicSiteUrl || '—'}</dd>
              <dt className="text-mute">Demo login</dt><dd className="font-mono">{String(isLocalMode() && env.enableDemoLogin)}</dd>
            </dl>
          </Card>
        </div>
      )}

      {tab === 'data' && <DataTab />}
    </Page>
  )
}
