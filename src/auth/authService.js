import { env, isLocalMode } from '../config/env'
import { http, toApiError, ApiError } from '../services/api/http'
import { tokenStore } from './tokenStore'

/*
  Authentication service.

  api mode (production):
    POST /auth/login        { email, password }        -> { mfaRequired: true, mfaToken } | { accessToken, expiresIn, user }
    POST /auth/mfa/verify   { mfaToken, code }         -> { accessToken, expiresIn, user }
    POST /auth/forgot-password { email }               -> 204
    POST /auth/reset-password { token, password }      -> 204
    POST /auth/logout                                  -> 204
  The backend must hash passwords, rate-limit attempts and enforce roles on every endpoint.

  local mode (DEMO ONLY):
    A visible demo account lets you explore the dashboard. It protects nothing:
    anyone can read the demo credentials, and all data stays in their own browser.
*/

export const DEMO_ACCOUNT = { email: 'demo@ashakiran.local', password: 'demo1234', otp: '246810' }
const DEMO_USER = { id: 'adm1', name: 'Demo Admin', email: DEMO_ACCOUNT.email, role: 'super_admin' }
const EIGHT_HOURS = 8 * 3600 * 1000

export const demoLoginAvailable = () => isLocalMode() && env.enableDemoLogin

/*
  Admin two-step verification is switched on the SERVER (ADMIN_MFA_ENABLED). The app asks GET /auth/config
  so it can hide the 6-digit-code screens while it is off. Demo mode follows VITE_ADMIN_MFA (default off).
*/
let mfaPromise = null
export function mfaEnabled() {
  if (isLocalMode()) return Promise.resolve(env.adminMfa)
  mfaPromise ||= http.get('/auth/config').then((r) => !!r.data?.mfaEnabled).catch(() => { mfaPromise = null; return false })
  return mfaPromise
}

export async function login({ email, password, remember }) {
  try {
    if (isLocalMode()) {
      if (!env.enableDemoLogin) throw new ApiError('Demo login is disabled. Set VITE_DATA_MODE=api to sign in with the backend.')
      await new Promise((r) => setTimeout(r, 500))
      if (email.trim().toLowerCase() !== DEMO_ACCOUNT.email || password !== DEMO_ACCOUNT.password) {
        throw new ApiError('Email or password is incorrect.', { status: 401 })
      }
      if (!env.adminMfa) return { session: saveSession({ accessToken: 'demo', expiresIn: EIGHT_HOURS / 1000, user: DEMO_USER }, remember, 'demo') }
      return { mfaRequired: true, mfaToken: 'demo-mfa', remember }
    }
    const { data } = await http.post('/auth/login', { email, password })
    if (data.mfaRequired) return { mfaRequired: true, mfaToken: data.mfaToken, mfaSetup: data.mfaSetup || null, remember }
    return { session: saveSession(data, remember) }
  } catch (e) {
    throw toApiError(e, 'Sign in failed. Please try again.')
  }
}

export async function verifyMfa({ mfaToken, code, remember }) {
  try {
    if (isLocalMode()) {
      await new Promise((r) => setTimeout(r, 400))
      if (code !== DEMO_ACCOUNT.otp) throw new ApiError('That code is not correct. Check it and try again.', { status: 401 })
      return saveSession({ accessToken: 'demo', expiresIn: EIGHT_HOURS / 1000, user: DEMO_USER }, remember, 'demo')
    }
    const { data } = await http.post('/auth/mfa/verify', { mfaToken, code })
    return saveSession(data, remember)
  } catch (e) {
    throw toApiError(e, 'Verification failed. Please try again.')
  }
}

export async function requestPasswordReset(email) {
  if (isLocalMode()) {
    throw new ApiError('Password reset needs the backend. In demo mode, use the demo account shown on the sign-in page.')
  }
  try {
    await http.post('/auth/forgot-password', { email })
  } catch (e) {
    throw toApiError(e)
  }
}

/** Sets a new password from an emailed reset or invitation link. */
export async function resetPassword(token, password) {
  if (isLocalMode()) throw new ApiError('Password links need the backend.')
  try {
    await http.post('/auth/reset-password', { token, password })
  } catch (e) {
    throw toApiError(e, 'The password could not be saved.')
  }
}

export async function logout() {
  try {
    if (!isLocalMode()) await http.post('/auth/logout')
  } catch {
    /* the local session is cleared regardless */
  } finally {
    tokenStore.clear()
  }
}

function saveSession(data, remember, mode = 'api') {
  const session = {
    token: data.accessToken || null,
    user: data.user,
    mode,
    expiresAt: Date.now() + (data.expiresIn ? data.expiresIn * 1000 : EIGHT_HOURS),
  }
  tokenStore.set(session, remember)
  return session
}

export const getSession = () => tokenStore.get()

export const ROLES = {
  super_admin: 'Super Admin',
  publisher: 'Editor · Publisher',
  editor: 'Editor',
  agent: 'Enquiries Agent',
}

const PERMS = {
  publishSocial: ['super_admin', 'publisher'],
  approveWhatsapp: ['super_admin'],
  manageAdmins: ['super_admin'],
  manageSettings: ['super_admin'],
  editContent: ['super_admin', 'publisher', 'editor'],
  deleteContent: ['super_admin', 'publisher'],
  handleEnquiries: ['super_admin', 'publisher', 'editor', 'agent'],
  manageAppointments: ['super_admin', 'publisher', 'agent'],
}

export const can = (user, perm) => !!user && (PERMS[perm] || []).includes(user.role)
