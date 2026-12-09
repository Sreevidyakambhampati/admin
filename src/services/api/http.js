import axios from 'axios'
import { env } from '../../config/env'
import { tokenStore } from '../../auth/tokenStore'

export class ApiError extends Error {
  constructor(message, { status = 0, fieldErrors = {}, code, cause } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
    this.code = code
    this.cause = cause
  }
}

/** Converts any thrown value (axios error, storage error, etc.) into an ApiError with a readable message. */
export function toApiError(error, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof ApiError) return error
  if (axios.isAxiosError(error)) {
    if (!error.response) return new ApiError('Could not reach the server. Check your connection and try again.', { cause: error, code: 'network' })
    const { status, data } = error.response
    let fieldErrors = {}
    if (data?.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) fieldErrors = data.errors
    if (Array.isArray(data?.fieldErrors)) data.fieldErrors.forEach((f) => { fieldErrors[f.field] = f.message })
    else if (data?.fieldErrors && typeof data.fieldErrors === 'object') fieldErrors = { ...fieldErrors, ...data.fieldErrors }
    const byStatus = {
      400: 'Some details are not valid. Check the highlighted fields.',
      401: 'Your session has ended. Please sign in again.',
      403: 'You do not have permission to do this.',
      404: 'This item no longer exists.',
      409: 'This item was changed by someone else. Reload and try again.',
      413: 'The file is too large.',
      429: 'Too many requests. Wait a moment and try again.',
    }
    return new ApiError(data?.message || byStatus[status] || (status >= 500 ? 'The server had a problem. Please try again shortly.' : fallback), { status, fieldErrors, cause: error })
  }
  if (error?.name === 'QuotaExceededError') {
    return new ApiError('Browser storage is full. Remove some uploaded images or export your data, then try again.', { code: 'quota', cause: error })
  }
  return new ApiError(error?.message || fallback, { cause: error })
}

export const http = axios.create({
  baseURL: env.apiBaseUrl || undefined,
  timeout: 30000,
  withCredentials: env.withCredentials,
  headers: { Accept: 'application/json' },
})

// Attach the bearer token (if any) to every request.
http.interceptors.request.use((config) => {
  const token = tokenStore.get()?.token
  if (token && token !== 'demo') config.headers.Authorization = `Bearer ${token}`
  return config
})

// A 401 from any call ends the session everywhere in the app.
http.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error?.response?.status === 401 && !String(error.config?.url || '').includes('/auth/')) {
      tokenStore.clear()
      window.dispatchEvent(new CustomEvent('auth:expired'))
    }
    return Promise.reject(error)
  },
)
