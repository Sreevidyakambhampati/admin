import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Copy, KeyRound, Pencil, RotateCcw, ShieldCheck, ShieldOff, Trash2, UserPlus, Users } from 'lucide-react'
import { Page } from '../../components/layout/AppLayout'
import { Avatar, Card, PageHeader } from '../../components/ui/Card'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, Input, Select } from '../../components/ui/Form'
import { Callout, EmptyState, ErrorState, PageLoading, StatusBadge } from '../../components/ui/Feedback'
import { Modal, useConfirm } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { SearchBox } from '../../components/ui/Toolbar'
import { useAsync } from '../../utils/useAsync'
import { useAuth } from '../../auth/AuthContext'
import { ROLES, mfaEnabled } from '../../auth/authService'
import { adminsRepo } from '../../services/repositories'
import { isLocalMode } from '../../config/env'
import { relTime } from '../../utils/format'

const ROLE_HELP = {
  super_admin: 'Everything, including settings, admin users and WhatsApp approvals.',
  publisher: 'Edit content, publish to social media and manage appointments.',
  editor: 'Edit website content, prepare drafts and handle enquiries.',
  agent: 'Handle enquiries and appointments.',
}

const schema = z.object({
  name: z.string().trim().min(2, { error: 'Name is required.' }).max(60),
  email: z.email({ error: 'Enter a valid email.' }),
  role: z.enum(['super_admin', 'publisher', 'editor', 'agent']),
})

function AdminModal({ open, item, existing, onClose, onSaved }) {
  const toast = useToast()
  const blank = { name: '', email: '', role: 'editor' }
  const { register, handleSubmit, reset, watch, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: blank })
  useEffect(() => { if (open) reset(item ? { name: item.name, email: item.email, role: item.role } : blank) }, [open, item]) // eslint-disable-line react-hooks/exhaustive-deps
  const onSubmit = async (v) => {
    if (existing.some((a) => a.email.toLowerCase() === v.email.toLowerCase() && a.id !== item?.id)) { setError('email', { message: 'This email already has an account.' }); return }
    try {
      const saved = item ? await adminsRepo.update(item.id, v) : await adminsRepo.create({ ...v, status: 'invited', twoFactor: false, lastActive: null })
      toast.success(item ? 'Admin updated' : 'Invitation created', item ? null : isLocalMode() ? 'Demo mode: no email was sent.' : 'Share the set-password link with them.')
      onSaved(saved, !item)
    } catch (e) {
      toast.error('Could not save', e.message)
    }
  }
  const role = watch('role')
  return (
    <Modal open={open} onClose={onClose} title={item ? 'Edit admin' : 'Invite admin'} size="md"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={handleSubmit(onSubmit)}>{item ? 'Save' : 'Send invite'}</Button></>}>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="an" error={errors.name?.message}><Input id="an" error={errors.name} {...register('name')} /></Field>
        <Field label="Email" htmlFor="ae" error={errors.email?.message}><Input id="ae" type="email" error={errors.email} {...register('email')} /></Field>
        <Field label="Role" htmlFor="ar" className="sm:col-span-2"><Select id="ar" {...register('role')}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <p className="text-[12px] text-mute sm:col-span-2">{ROLE_HELP[role]}</p>
      </form>
    </Modal>
  )
}

/** Shows a one-time set-password link (sent by email too when the server has SMTP configured). */
function LinkModal({ link, onClose }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(link.url); setCopied(true) } catch { /* clipboard blocked */ } }
  return (
    <Modal open={!!link} onClose={onClose} title="Set-password link" size="md" footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      {link && (
        <div className="flex flex-col gap-3 text-[13px]">
          <p>Send this link to <b>{link.email}</b> privately (not in a group). It works once and expires in 72 hours. After setting a password they can sign in.</p>
          <div className="flex items-center gap-2 rounded-xl border border-line-2 bg-white px-3 py-2">
            <code className="flex-1 font-mono text-[12px] break-all">{link.url}</code>
            <IconButton icon={Copy} label="Copy link" onClick={copy} />
          </div>
          {copied && <span className="text-[12px] text-ok">Copied</span>}
          <p className="text-[11.5px] text-mute">If email is configured on the server, the same link was also emailed to them.</p>
        </div>
      )}
    </Modal>
  )
}

export default function Admins() {
  const toast = useToast()
  const confirm = useConfirm()
  const { user } = useAuth()
  const { status, data, error, reload, setData } = useAsync(() => adminsRepo.list())
  const [q, setQ] = useState('')
  const [mfa, setMfa] = useState(false)
  useEffect(() => { mfaEnabled().then(setMfa) }, [])
  const [modal, setModal] = useState({ open: false, item: null })
  const [link, setLink] = useState(null)

  if (status === 'loading') return <PageLoading />
  if (!data) return <Page><ErrorState message={error?.message} onRetry={reload} /></Page>

  const superAdmins = data.filter((a) => a.role === 'super_admin' && a.status === 'active')
  const list = data.filter((a) => `${a.name} ${a.email}`.toLowerCase().includes(q.toLowerCase()))

  const remove = async (a) => {
    if (a.id === user.id) { toast.error('You cannot remove your own account'); return }
    if (a.role === 'super_admin' && superAdmins.length <= 1) { toast.error('At least one Super Admin is required'); return }
    if (!(await confirm({ title: `Remove ${a.name}?`, message: 'They will lose access to the dashboard immediately.', confirmLabel: 'Remove', danger: true }))) return
    try {
      await adminsRepo.remove(a.id)
      setData((d) => d.filter((x) => x.id !== a.id))
      toast.success('Admin removed')
    } catch (e) {
      toast.error('Could not remove', e.message)
    }
  }

  const newLink = async (a) => {
    try {
      const res = await adminsRepo.newLink(a.id)
      setLink({ email: a.email, url: res.inviteLink })
    } catch (e) {
      toast.error('Could not create a link', e.message)
    }
  }

  const resetMfa = async (a) => {
    if (!(await confirm({ title: `Reset two-step verification for ${a.name}?`, message: 'They will set it up again with a new key at their next sign-in. Use this only if they lost their phone, after confirming who they are.', confirmLabel: 'Reset' }))) return
    try {
      const saved = await adminsRepo.resetMfa(a.id)
      setData((d) => d.map((x) => (x.id === saved.id ? saved : x)))
      toast.success('Two-step verification reset')
    } catch (e) {
      toast.error('Could not reset', e.message)
    }
  }

  return (
    <Page className="max-w-[1000px]">
      <PageHeader title="Admin Users" description="Who can sign in and what they can do." actions={<Button variant="primary" icon={UserPlus} onClick={() => setModal({ open: true, item: null })}>Invite admin</Button>} />
      {isLocalMode() && <Callout tone="warn" className="mb-4">Demo mode: this list is sample data. Only the demo account can sign in. In production, the backend creates accounts, sends invitations and enforces two-factor authentication.</Callout>}
      <SearchBox value={q} onChange={setQ} placeholder="Search name or email" className="mb-4 sm:w-72" />
      <Card>
        {list.length === 0 ? <EmptyState icon={Users} title="No matching admins" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[12.5px]">
              <thead className="text-[11px] tracking-wide text-mute uppercase">
                <tr className="border-b border-line"><th className="px-4 py-2.5 font-semibold">User</th><th className="px-2 py-2.5 font-semibold">Role</th>{mfa && <th className="px-2 py-2.5 font-semibold">2FA</th>}<th className="px-2 py-2.5 font-semibold">Status</th><th className="px-2 py-2.5 font-semibold">Last active</th><th className="px-4 py-2.5" /></tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><Avatar name={a.name} size="sm" /><div><b className="block">{a.name}{a.id === user.id && <span className="ml-1.5 text-[11px] font-normal text-mute">(you)</span>}</b><span className="text-[11.5px] text-mute">{a.email}</span></div></div></td>
                    <td className="px-2 py-2.5">{ROLES[a.role]}</td>
                    {mfa && <td className="px-2 py-2.5">{a.twoFactor ? <span className="flex items-center gap-1 text-ok"><ShieldCheck size={14} />On</span> : <span className="flex items-center gap-1 text-warn"><ShieldOff size={14} />Off</span>}</td>}
                    <td className="px-2 py-2.5"><StatusBadge status={a.status} /></td>
                    <td className="px-2 py-2.5 text-mute">{a.lastActive ? relTime(a.lastActive) : '—'}</td>
                    <td className="px-4 py-2.5"><div className="flex justify-end gap-0.5">
                      <IconButton icon={Pencil} label="Edit" onClick={() => setModal({ open: true, item: a })} />
                      {!isLocalMode() && a.id !== user.id && <IconButton icon={KeyRound} label="New set-password link" onClick={() => newLink(a)} />}
                      {!isLocalMode() && mfa && a.id !== user.id && a.twoFactor && <IconButton icon={RotateCcw} label="Reset two-step verification" onClick={() => resetMfa(a)} />}
                      <IconButton icon={Trash2} label="Remove" className="text-err" disabled={a.id === user.id} onClick={() => remove(a)} />
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <AdminModal open={modal.open} item={modal.item} existing={data} onClose={() => setModal({ open: false, item: null })}
        onSaved={(saved, isNew) => {
          const { inviteLink, ...rec } = saved
          setData((d) => (isNew ? [...d, rec] : d.map((x) => (x.id === rec.id ? rec : x))))
          setModal({ open: false, item: null })
          if (inviteLink) setLink({ email: rec.email, url: inviteLink })
        }} />
      <LinkModal link={link} onClose={() => setLink(null)} />
    </Page>
  )
}
