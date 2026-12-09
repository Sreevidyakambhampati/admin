import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, Copy, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, Smartphone } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Field, Input } from '../../components/ui/Form'
import { Callout } from '../../components/ui/Feedback'
import { Brand } from '../../components/layout/Sidebar'
import { useAuth } from '../../auth/AuthContext'
import * as auth from '../../auth/authService'
import { configProblems, isLocalMode } from '../../config/env'

function AuthShell({ children }) {
  const problems = configProblems()
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-maroon-900 lg:block">
        <div className="ph dark person absolute inset-0 opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-maroon-900 via-maroon-900/60 to-transparent" />
        <div className="absolute inset-x-12 bottom-14 text-ivory">
          <p className="mb-3 text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">Admin Console</p>
          <h1 className="font-serif text-[44px] leading-[1.05] font-semibold">Manage the website, enquiries and publishing in one place.</h1>
          <p className="mt-4 max-w-md text-[13.5px] text-ivory/75">Only authorised team members should sign in. All actions are recorded.</p>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center bg-canvas px-5 py-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-8"><Brand /></div>
          {problems.length > 0 && <Callout tone="err" className="mb-4"><b>Configuration problem</b><ul className="mt-1 list-disc pl-4">{problems.map((p) => <li key={p}>{p}</li>)}</ul></Callout>}
          {children}
        </div>
      </div>
    </div>
  )
}

const loginSchema = z.object({
  email: z.email({ error: 'Enter a valid email address.' }),
  password: z.string().min(1, { error: 'Enter your password.' }),
  remember: z.boolean(),
})

export function Login() {
  const [mfa, setMfa] = useState(false)
  useEffect(() => { auth.mfaEnabled().then(setMfa) }, [])
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const demo = auth.demoLoginAvailable()
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: false },
  })

  if (session) return <Navigate to={location.state?.from || '/'} replace />

  const onSubmit = async (values) => {
    setError('')
    try {
      const res = await auth.login(values)
      if (res.mfaRequired) navigate('/login/verify', { state: { mfaToken: res.mfaToken, mfaSetup: res.mfaSetup, remember: values.remember, email: values.email, from: location.state?.from } })
    } catch (e) {
      setError(e.message)
    }
  }

  const fillDemo = () => {
    setValue('email', auth.DEMO_ACCOUNT.email, { shouldValidate: true })
    setValue('password', auth.DEMO_ACCOUNT.password, { shouldValidate: true })
  }

  return (
    <AuthShell>
      <h2 className="text-[24px] font-semibold tracking-[-0.01em]">Sign in</h2>
      <p className="mt-1 mb-6 text-[13px] text-mute">Use your team account.{mfa ? ' You’ll confirm with a one-time code next.' : ''}</p>

      {demo && (
        <Callout tone="warn" className="mb-5">
          <b>Demo mode — not real security.</b> Data is stored only in this browser. Demo account: <code>{auth.DEMO_ACCOUNT.email}</code> / <code>{auth.DEMO_ACCOUNT.password}</code>{mfa && <>, code <code>{auth.DEMO_ACCOUNT.otp}</code></>}.
          <button type="button" onClick={fillDemo} className="mt-1.5 block font-semibold underline">Fill demo credentials</button>
        </Callout>
      )}
      {!demo && isLocalMode() && <Callout tone="err" className="mb-5">Demo login is disabled and no backend is configured. Set <code>VITE_DATA_MODE=api</code> and <code>VITE_API_BASE_URL</code>.</Callout>}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {error && <Callout tone="err">{error}</Callout>}
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="username" placeholder="you@example.com" error={errors.email} {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} aside={<Link to="/forgot-password" className="font-semibold text-maroon hover:underline">Forgot password?</Link>}>
          <div className="relative">
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" error={errors.password} className="pr-10" {...register('password')} />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-mute hover:text-ink">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          </div>
        </Field>
        <label className="flex items-center gap-2 text-[12.5px] text-[#4A454B]">
          <input type="checkbox" className="h-4 w-4 accent-maroon" {...register('remember')} />Keep me signed in on this device (8 hours)
        </label>
        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} icon={Lock} className="mt-1 w-full">Continue</Button>
      </form>
      <p className="mt-6 text-center text-[11.5px] text-faint">Protected area. Unauthorised access is prohibited.</p>
    </AuthShell>
  )
}

export function Verify() {
  const { session, completeLogin } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const st = location.state
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const refs = useRef([])

  useEffect(() => { refs.current[0]?.focus() }, [])

  if (session) return <Navigate to={st?.from || '/'} replace />
  if (!st?.mfaToken) return <Navigate to="/login" replace />

  const submit = async (code) => {
    setBusy(true)
    setError('')
    try {
      const s = await auth.verifyMfa({ mfaToken: st.mfaToken, code, remember: st.remember })
      completeLogin(s)
      navigate(st.from || '/', { replace: true })
    } catch (e) {
      setError(e.message)
      setDigits(['', '', '', '', '', ''])
      refs.current[0]?.focus()
    } finally {
      setBusy(false)
    }
  }

  const setAt = (i, v) => {
    const clean = v.replace(/\D/g, '')
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split('')
      const filled = [...next, ...Array(6 - next.length).fill('')]
      setDigits(filled)
      refs.current[Math.min(next.length, 5)]?.focus()
      if (next.length === 6) submit(next.join(''))
      return
    }
    const next = [...digits]
    next[i] = clean
    setDigits(next)
    if (clean && i < 5) refs.current[i + 1]?.focus()
    if (next.every(Boolean)) submit(next.join(''))
  }

  return (
    <AuthShell>
      <span className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-soft text-maroon"><ShieldCheck size={24} /></span>
      <h2 className="text-[24px] font-semibold tracking-[-0.01em]">Two-step verification</h2>
      {st.mfaSetup ? (
        <MfaSetup setup={st.mfaSetup} email={st.email} />
      ) : (
        <p className="mt-1 mb-6 text-[13px] text-mute">Enter the 6-digit code from your authenticator app for <b className="text-ink">{st.email}</b>.</p>
      )}
      {auth.demoLoginAvailable() && <Callout tone="warn" className="mb-5">Demo code: <code>{auth.DEMO_ACCOUNT.otp}</code></Callout>}
      {error && <Callout tone="err" className="mb-4">{error}</Callout>}
      <form onSubmit={(e) => { e.preventDefault(); if (digits.every(Boolean)) submit(digits.join('')) }}>
        <div className="mb-5 flex justify-between gap-2">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (refs.current[i] = el)}
              value={d}
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              aria-label={`Digit ${i + 1}`}
              maxLength={6}
              disabled={busy}
              onChange={(e) => setAt(i, e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Backspace' && !d && i > 0) refs.current[i - 1]?.focus() }}
              className="h-14 w-full rounded-xl border border-line-2 bg-white text-center text-[22px] font-semibold shadow-xs outline-none focus:border-maroon focus:ring-3 focus:ring-maroon/15"
            />
          ))}
        </div>
        <Button type="submit" variant="primary" size="lg" loading={busy} icon={KeyRound} disabled={!digits.every(Boolean)} className="w-full">Verify and sign in</Button>
      </form>
      <Link to="/login" className="mt-5 flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-mute hover:text-maroon"><ArrowLeft size={14} />Back to sign in</Link>
    </AuthShell>
  )
}

/** First sign-in: the server generated a TOTP secret; the user adds it to an authenticator app. */
function MfaSetup({ setup, email }) {
  const [copied, setCopied] = useState(false)
  const grouped = setup.secret.match(/.{1,4}/g).join(' ')
  const copy = async () => {
    try { await navigator.clipboard.writeText(setup.secret); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked */ }
  }
  return (
    <div className="mt-1 mb-6">
      <p className="text-[13px] text-mute">Set up two-step verification for <b className="text-ink">{email}</b>. You only do this once.</p>
      <ol className="mt-4 flex list-decimal flex-col gap-3 pl-5 text-[13px] text-[#4A454B]">
        <li>Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…).</li>
        <li>
          Add an account with this setup key (time-based):
          <span className="mt-2 flex items-center gap-2 rounded-xl border border-line-2 bg-white px-3 py-2">
            <code className="flex-1 font-mono text-[13px] tracking-wider break-all text-ink">{grouped}</code>
            <button type="button" onClick={copy} className="rounded p-1 text-mute hover:text-maroon" aria-label="Copy setup key"><Copy size={15} /></button>
          </span>
          {copied && <span className="mt-1 block text-[11.5px] text-ok">Copied</span>}
          <a href={setup.otpauthUri} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-maroon hover:underline"><Smartphone size={14} />On this phone? Open in authenticator app</a>
        </li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <p className="mt-3 text-[11.5px] text-faint">Keep the key private. If you lose your phone, a Super Admin can reset two-step verification for you.</p>
    </div>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const invite = params.get('invite') === '1'
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const schema = z.object({
    password: z.string().min(10, { error: 'Use at least 10 characters.' }).regex(/[A-Za-z]/, { error: 'Include at least one letter.' }).regex(/\d/, { error: 'Include at least one number.' }),
    confirm: z.string(),
  }).refine((v) => v.password === v.confirm, { path: ['confirm'], error: 'The passwords don’t match.' })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } })
  const onSubmit = async ({ password }) => {
    setError('')
    try {
      await auth.resetPassword(token, password)
      setDone(true)
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <AuthShell>
      <span className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-soft text-maroon"><KeyRound size={22} /></span>
      <h2 className="text-[24px] font-semibold tracking-[-0.01em]">{invite ? 'Set up your account' : 'Choose a new password'}</h2>
      {!token ? (
        <Callout tone="err" className="mt-5">This link is incomplete. Open the link from your email again, or ask for a new one.</Callout>
      ) : done ? (
        <>
          <Callout tone="ok" className="mt-5">Password saved. Sign in with your new password.</Callout>
          <Button to="/login" variant="primary" size="lg" className="mt-5 w-full">Go to sign in</Button>
        </>
      ) : (
        <>
          <p className="mt-1 mb-6 text-[13px] text-mute">At least 10 characters, with letters and numbers.</p>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {error && <Callout tone="err">{error}</Callout>}
            <Field label="New password" htmlFor="np" error={errors.password?.message}>
              <Input id="np" type="password" autoComplete="new-password" error={errors.password} {...register('password')} />
            </Field>
            <Field label="Confirm password" htmlFor="np2" error={errors.confirm?.message}>
              <Input id="np2" type="password" autoComplete="new-password" error={errors.confirm} {...register('confirm')} />
            </Field>
            <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">Save password</Button>
          </form>
        </>
      )}
    </AuthShell>
  )
}

export function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(z.object({ email: z.email({ error: 'Enter a valid email address.' }) })),
    defaultValues: { email: '' },
  })
  const onSubmit = async ({ email }) => {
    setError('')
    try {
      await auth.requestPasswordReset(email)
      setSent(true)
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <AuthShell>
      <span className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-soft text-maroon"><Mail size={22} /></span>
      <h2 className="text-[24px] font-semibold tracking-[-0.01em]">Reset your password</h2>
      {sent ? (
        <>
          <Callout tone="ok" className="mt-5">If an account exists for that email, a reset link is on its way. It expires in 30 minutes.</Callout>
          <Link to="/login" className="mt-6 flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-maroon"><ArrowLeft size={14} />Back to sign in</Link>
        </>
      ) : (
        <>
          <p className="mt-1 mb-6 text-[13px] text-mute">Enter your team email and we’ll send a reset link.</p>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {error && <Callout tone={isLocalMode() ? 'warn' : 'err'}>{error}</Callout>}
            <Field label="Email" htmlFor="femail" error={errors.email?.message}>
              <Input id="femail" type="email" autoComplete="username" error={errors.email} {...register('email')} />
            </Field>
            <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full">Send reset link</Button>
          </form>
          <Link to="/login" className="mt-5 flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-mute hover:text-maroon"><ArrowLeft size={14} />Back to sign in</Link>
        </>
      )}
    </AuthShell>
  )
}
