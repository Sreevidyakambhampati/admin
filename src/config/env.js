const raw = import.meta.env
const clean = (v) => (typeof v === 'string' ? v.trim() : '')

export const env = {
  dataMode: (clean(raw.VITE_DATA_MODE) || 'local').toLowerCase(), // 'local' | 'api'
  apiBaseUrl: clean(raw.VITE_API_BASE_URL).replace(/\/+$/, ''),
  withCredentials: clean(raw.VITE_API_WITH_CREDENTIALS) === 'true',
  enableDemoLogin: clean(raw.VITE_ENABLE_DEMO_LOGIN) !== 'false',
  // Demo mode only: show the 6-digit code step. In api mode the server decides (ADMIN_MFA_ENABLED).
  adminMfa: clean(raw.VITE_ADMIN_MFA) === 'true',
  publicSiteUrl: clean(raw.VITE_PUBLIC_SITE_URL).replace(/\/+$/, ''),
  isProd: raw.PROD,
}

export const isLocalMode = () => env.dataMode !== 'api'

export function configProblems() {
  const p = []
  if (!['local', 'api'].includes(env.dataMode)) p.push(`VITE_DATA_MODE must be "local" or "api" (got "${env.dataMode}").`)
  if (env.dataMode === 'api' && !env.apiBaseUrl) p.push('VITE_API_BASE_URL is required when VITE_DATA_MODE is "api".')
  if (import.meta.env.PROD && /\/\/(localhost|127\.0\.0\.1)/.test(env.apiBaseUrl)) p.push('VITE_API_BASE_URL points to localhost in a production build. Use the public HTTPS API address.')
  return p
}

export const publicUrl = (path = '') => (env.publicSiteUrl ? `${env.publicSiteUrl}${path}` : '')
